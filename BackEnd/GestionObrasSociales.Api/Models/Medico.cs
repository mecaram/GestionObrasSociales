namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Médico. Mapea la tabla existente dbo.Medicos.
/// En las matrículas, el sistema original guarda 0 cuando no hay dato.
/// </summary>
public class Medico
{
    public int Id { get; set; }
    public string? Nombre { get; set; }
    public string? IdCategoria { get; set; }
    public int? MatriculaProvincial { get; set; }
    public int? MatriculaNacional { get; set; }
    public int? IdEspecialidad { get; set; }

    public Especialidad? Especialidad { get; set; }
}
