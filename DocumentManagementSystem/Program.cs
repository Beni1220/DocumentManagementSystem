using DocumentManagementSystem.BusinessLogic.Messaging;
using DocumentManagementSystem.BusinessLogic.Messaging.Interfaces;
using DocumentManagementSystem.BusinessLogic.Services;          
using DocumentManagementSystem.BusinessLogic.Services.Interfaces;
using DocumentManagementSystem.BusinessLogic.Storage;
using DocumentManagementSystem.Consumers;
using DocumentManagementSystem.DataAccess.Context;
using DocumentManagementSystem.DataAccess.Repositories;
using DocumentManagementSystem.DataAccess.Repositories.Interfaces;
using DocumentManagementSystem.Exceptions;
using DocumentManagementSystem.Services;
using DocumentManagementSystem.Storage.Interfaces;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;


var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<DMSContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("Default"),
        b => b.MigrationsAssembly("DocumentManagementSystem.DataAccess")));

builder.Services.AddScoped<IDocumentService, DocumentService>();
builder.Services.AddScoped<IDocumentRepository, DocumentRepository>();
builder.Services.AddScoped<IMessagePublisher, RabbitMqPublisher>();
builder.Services.AddScoped<IFileStorage, MinioFileStorage>();
builder.Services.AddHttpClient<IDocumentSearchService, ElasticsearchDocumentSearchService>((services, client) =>
{
    var endpoint = services.GetRequiredService<IConfiguration>()["Elasticsearch:Url"]!;
    client.BaseAddress = new Uri(endpoint.EndsWith('/') ? endpoint : endpoint + "/");
});

builder.Services.AddControllers();
builder.Services.AddOpenApi();

builder.Services.AddAutoMapper(cfg => cfg.AddMaps(typeof(Program).Assembly));

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

builder.Services.AddHostedService<SummaryResultConsumer>();

var app = builder.Build();

app.UseExceptionHandler();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<DMSContext>();
    db.Database.Migrate();
}

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();
}

app.UseHttpsRedirection();
app.UseAuthorization();
app.MapControllers();

app.Run();
