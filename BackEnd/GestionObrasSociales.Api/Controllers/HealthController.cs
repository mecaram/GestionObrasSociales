using GestionObrasSociales.Api.Data;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/health")]
public class HealthController : ControllerBase
{
    private static readonly TimeSpan TiempoMaximoBaseDeDatos = TimeSpan.FromSeconds(5);

    private readonly AppDbContext _db;
    private readonly ILogger<HealthController> _logger;

    public HealthController(AppDbContext db, ILogger<HealthController> logger)
    {
        _db = db;
        _logger = logger;
    }

    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken cancellationToken)
    {
        var baseDeDatosDisponible = await PuedeConectarAsync(cancellationToken);

        var resultado = new
        {
            estado = baseDeDatosDisponible ? "ok" : "degradado",
            api = true,
            baseDeDatos = baseDeDatosDisponible,
            fechaHoraUtc = DateTime.UtcNow
        };

        return baseDeDatosDisponible
            ? Ok(resultado)
            : StatusCode(StatusCodes.Status503ServiceUnavailable, resultado);
    }

    private async Task<bool> PuedeConectarAsync(CancellationToken cancellationToken)
    {
        using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        cts.CancelAfter(TiempoMaximoBaseDeDatos);

        try
        {
            return await _db.Database.CanConnectAsync(cts.Token);
        }
        catch (Exception ex)
        {
            // El detalle queda solo en el log del servidor; no se expone al cliente.
            _logger.LogWarning(ex, "No se pudo conectar con la base de datos.");
            return false;
        }
    }
}
