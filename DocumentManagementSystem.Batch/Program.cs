using System.Globalization;
using System.Xml;
using System.Xml.Linq;
using Npgsql;

var connectionString = Environment.GetEnvironmentVariable("ConnectionStrings__Default")
    ?? throw new InvalidOperationException("ConnectionStrings__Default is required.");
var input = Environment.GetEnvironmentVariable("Batch__InputFolder") ?? "/batch/input";
var archive = Environment.GetEnvironmentVariable("Batch__ArchiveFolder") ?? "/batch/archive";
var pattern = Environment.GetEnvironmentVariable("Batch__FilePattern") ?? "access-*.xml";
var time = TimeOnly.ParseExact(Environment.GetEnvironmentVariable("Batch__DailyTime") ?? "01:00", "HH:mm", CultureInfo.InvariantCulture);
var zone = TimeZoneInfo.FindSystemTimeZoneById(Environment.GetEnvironmentVariable("Batch__TimeZone") ?? "UTC");
var once = args.Contains("--once", StringComparer.Ordinal);

async Task ProcessAsync()
{
    Directory.CreateDirectory(input);
    Directory.CreateDirectory(archive);
    await using var db = new NpgsqlConnection(connectionString);
    await db.OpenAsync();
    await using (var setup = new NpgsqlCommand("""
        CREATE TABLE IF NOT EXISTS access_log_imports (
            source text NOT NULL, event_id text NOT NULL, occurred_at timestamptz NOT NULL,
            actor text NOT NULL, action text NOT NULL, resource text NOT NULL,
            outcome text NOT NULL, imported_at timestamptz NOT NULL DEFAULT now(),
            PRIMARY KEY (source, event_id)
        )
        """, db)) await setup.ExecuteNonQueryAsync();

    foreach (var file in Directory.GetFiles(input, pattern).OrderBy(x => x, StringComparer.Ordinal))
    {
        try
        {
            // XML is treated as untrusted input. DTDs and external entities are disabled.
            using var reader = XmlReader.Create(file, new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null });
            var xml = XDocument.Load(reader);
            var root = xml.Root;
            if (root?.Name != "accessLogs" || string.IsNullOrWhiteSpace((string?)root.Attribute("source")))
                throw new FormatException("Expected accessLogs with a source attribute.");
            var source = (string)root.Attribute("source")!;
            var events = root.Elements().ToList();
            if (events.Any(e => e.Name != "event")) throw new FormatException("Only event elements are allowed.");
            await using var tx = await db.BeginTransactionAsync();
            foreach (var entry in events)
            {
                string Required(string name) => (string?)entry.Attribute(name) is { Length: > 0 } value ? value : throw new FormatException($"Missing {name}.");
                var id = Required("id");
                var occurred = DateTimeOffset.Parse(Required("occurredAt"), CultureInfo.InvariantCulture, DateTimeStyles.None);
                var actor = Required("actor");
                var action = Required("action");
                var resource = Required("resource");
                var outcome = Required("outcome");
                await using var insert = new NpgsqlCommand("""
                    INSERT INTO access_log_imports (source, event_id, occurred_at, actor, action, resource, outcome)
                    VALUES (@source, @id, @occurred, @actor, @action, @resource, @outcome)
                    ON CONFLICT (source, event_id) DO NOTHING
                    """, db, tx);
                insert.Parameters.AddWithValue("source", source);
                insert.Parameters.AddWithValue("id", id);
                insert.Parameters.AddWithValue("occurred", occurred);
                insert.Parameters.AddWithValue("actor", actor);
                insert.Parameters.AddWithValue("action", action);
                insert.Parameters.AddWithValue("resource", resource);
                insert.Parameters.AddWithValue("outcome", outcome);
                await insert.ExecuteNonQueryAsync();
            }
            await tx.CommitAsync();
            var destination = Path.Combine(archive, Path.GetFileName(file));
            if (File.Exists(destination)) destination = Path.Combine(archive, $"{Path.GetFileNameWithoutExtension(file)}-{Guid.NewGuid():N}.xml");
            File.Move(file, destination);
            Console.WriteLine($"Processed {Path.GetFileName(file)}: {events.Count} events; archived to {destination}");
        }
        catch (Exception ex)
        {
            Console.Error.WriteLine($"Failed {Path.GetFileName(file)}: {ex.Message}");
            if (once) Environment.ExitCode = 1;
        }
    }
}

if (once) { await ProcessAsync(); return; }
while (true)
{
    var now = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, zone);
    var next = now.Date.Add(time.ToTimeSpan());
    if (next <= now.DateTime) next = next.AddDays(1);
    var nextUtc = TimeZoneInfo.ConvertTimeToUtc(next, zone);
    var delay = nextUtc - DateTime.UtcNow;
    Console.WriteLine($"Next batch run: {nextUtc:O}");
    await Task.Delay(delay > TimeSpan.Zero ? delay : TimeSpan.Zero);
    await ProcessAsync();
}
