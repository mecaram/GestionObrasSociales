using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.Services;
using Microsoft.EntityFrameworkCore;

const string PoliticaCorsFrontEnd = "FrontEndDesarrollo";

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException("No se encontró la cadena de conexión 'DefaultConnection'.");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlServer(connectionString));

builder.Services.AddScoped<BeneficiariosService>();
builder.Services.AddScoped<MedicosService>();
builder.Services.AddScoped<EspecialidadesService>();
builder.Services.AddScoped<GruposService>();
builder.Services.AddScoped<NomencladorService>();
builder.Services.AddScoped<LiquidacionesService>();
builder.Services.AddScoped<LiquidacionExcelService>();
builder.Services.AddScoped<OrdenPagoService>();
builder.Services.AddScoped<PrestadoresService>();
builder.Services.AddScoped<MetodosPagoService>();
builder.Services.AddScoped<ConsultoriosService>();
builder.Services.AddScoped<ServiciosService>();
builder.Services.AddScoped<LocalidadesService>();
builder.Services.AddScoped<CuentasService>();
builder.Services.AddScoped<BancosService>();
builder.Services.AddScoped<EmpresasService>();
builder.Services.AddScoped<ProveedoresService>();
builder.Services.AddScoped<ImportesSuscripcionesService>();
builder.Services.AddScoped<FamiliaresService>();
builder.Services.AddScoped<CierresService>();
builder.Services.AddScoped<CobranzasSuscripcionesService>();
builder.Services.AddScoped<GastosCompartidosService>();

builder.Services.AddProblemDetails();
builder.Services.AddControllers();
builder.Services.AddOpenApi();

builder.Services.AddCors(options =>
{
    options.AddPolicy(PoliticaCorsFrontEnd, policy =>
        policy.WithOrigins("http://localhost:4200")
              .AllowAnyHeader()
              .AllowAnyMethod());
});

// QuestPDF: licencia Community (gratuita para organizaciones que facturan menos de USD 1 millón por año).
QuestPDF.Settings.License = QuestPDF.Infrastructure.LicenseType.Community;

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "GestionObrasSociales.Api v1");
    });
    app.UseCors(PoliticaCorsFrontEnd);
}

// Aplicación publicada (ver publicar.ps1): la API también sirve el frontend compilado desde wwwroot.
// Corre en la misma computadora por http://localhost, por eso no redirige a https.
// index.html no se guarda en la caché del navegador: después de publicar una versión nueva, al abrir
// o recargar la página se toma la nueva. Los .js y .css llevan un hash en el nombre y sí se cachean.
var archivosFrontEnd = new StaticFileOptions
{
    OnPrepareResponse = contexto =>
    {
        if (contexto.File.Name.Equals("index.html", StringComparison.OrdinalIgnoreCase))
        {
            contexto.Context.Response.Headers.CacheControl = "no-cache, no-store, must-revalidate";
        }
    },
};
app.UseDefaultFiles();
app.UseStaticFiles(archivosFrontEnd);

app.UseAuthorization();

app.MapControllers();

// Rutas de la API inexistentes: 404. Cualquier otra ruta (por ejemplo /procesos/liquidaciones/1137)
// es una pantalla de Angular: se devuelve index.html y el router del frontend la resuelve.
app.Map("api/{**resto}", () => Results.NotFound());
app.MapFallbackToFile("index.html", archivosFrontEnd);

app.Run();
