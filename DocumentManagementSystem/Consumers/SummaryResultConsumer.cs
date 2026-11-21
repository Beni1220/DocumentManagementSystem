using DocumentManagementSystem.BusinessLogic.Services.Interfaces;
using DocumentManagementSystem.DataAccess.Exceptions;
using Domain.Massages;
using RabbitMQ.Client;
using RabbitMQ.Client.Events;
using System.Text.Json;

namespace DocumentManagementSystem.Consumers
{
    public class SummaryResultConsumer : BackgroundService
    {
        private readonly IConfiguration _configuration;
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<SummaryResultConsumer> _logger;

        public SummaryResultConsumer(IConfiguration configuration, IServiceScopeFactory scopeFactory,
            ILogger<SummaryResultConsumer> logger)
        {
            _configuration = configuration;
            _scopeFactory = scopeFactory;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            var factory = new ConnectionFactory
            {
                HostName = _configuration["RabbitMq:HostName"]!,
                Port = int.Parse(_configuration["RabbitMq:Port"]!),
                UserName = _configuration["RabbitMq:UserName"]!,
                Password = _configuration["RabbitMq:Password"]!
            };

            await using var connection = await ConnectWithRetryAsync(factory, stoppingToken);
            await using var channel = await connection.CreateChannelAsync(cancellationToken: stoppingToken);

            await channel.QueueDeclareAsync(
                queue: QueueNames.SummaryResult,
                durable: true,
                exclusive: false,
                autoDelete: false,
                arguments: null,
                cancellationToken: stoppingToken);

            await channel.BasicQosAsync(0, 1, false, stoppingToken);

            var consumer = new AsyncEventingBasicConsumer(channel);
            consumer.ReceivedAsync += async (sender, ea) =>
            {
                try
                {
                    var message = JsonSerializer.Deserialize<SummaryResultMessage>(ea.Body.Span)
                                  ?? throw new InvalidOperationException("Message is empty");

                    if (message.Success && !string.IsNullOrWhiteSpace(message.Summary))
                    {
                        using var scope = _scopeFactory.CreateScope();
                        var service = scope.ServiceProvider.GetRequiredService<IDocumentService>();

                        try
                        {
                            service.SaveSummary(message.DocumentId, message.Summary);
                        }
                        catch (DocumentNotFoundException)
                        {
                            _logger.LogWarning("Document {DocumentId} no longer exists, summary discarded",
                                message.DocumentId);
                        }
                    }
                    else
                    {
                        _logger.LogWarning("No summary for document {DocumentId}: {Error}",
                            message.DocumentId, message.Error);
                    }

                    await channel.BasicAckAsync(ea.DeliveryTag, false);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Could not process summary result {DeliveryTag}", ea.DeliveryTag);
                    await channel.BasicNackAsync(ea.DeliveryTag, false, false);
                }
            };

            await channel.BasicConsumeAsync(
                queue: QueueNames.SummaryResult,
                autoAck: false,
                consumer: consumer,
                cancellationToken: stoppingToken);

            _logger.LogInformation("REST server is waiting for summaries on {Queue}", QueueNames.SummaryResult);

            await Task.Delay(Timeout.Infinite, stoppingToken);
        }

        private async Task<IConnection> ConnectWithRetryAsync(ConnectionFactory factory, CancellationToken ct)
        {
            for (var attempt = 1; ; attempt++)
            {
                try
                {
                    return await factory.CreateConnectionAsync(ct);
                }
                catch (Exception ex) when (!ct.IsCancellationRequested)
                {
                    _logger.LogWarning(ex, "RabbitMQ not reachable (attempt {Attempt}), retrying in 5 seconds", attempt);
                    await Task.Delay(TimeSpan.FromSeconds(5), ct);
                }
            }
        }
    }
}