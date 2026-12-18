using System.Text.RegularExpressions;
using ClosedXML.Excel;
using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

/// <summary>Archivo generado para descargar.</summary>
public record ArchivoGenerado(byte[] Contenido, string Nombre, string TipoContenido);

/// <summary>
/// Planilla Excel de una liquidación para presentar: encabezado con prestador, período y CUIT, un renglón
/// por práctica y el total. Igual que la planilla que se presentaba, el total es la suma de la columna
/// V. UNITARIO (no cantidad × valor unitario).
/// </summary>
public partial class LiquidacionExcelService
{
    private const string TipoXlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private const string FormatoImporte = "\"$\" #,##0.00";

    private static readonly string[] Columnas =
        ["TIPO", "NRO DOC.", "APELLIDO Y NOMBRES", "FECHA", "CODIGO", "DESCRIPCION", "CANTIDAD", "V. UNITARIO"];

    private readonly AppDbContext _db;

    public LiquidacionExcelService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>null si la liquidación no existe.</summary>
    public async Task<ArchivoGenerado?> GenerarAsync(int idLiquidacion, CancellationToken ct)
    {
        var liquidacion = await _db.Liquidaciones.AsNoTracking()
            .Include(l => l.Prestador)
            .FirstOrDefaultAsync(l => l.Id == idLiquidacion, ct);
        if (liquidacion is null)
        {
            return null;
        }

        // En el orden en que se cargaron, como la planilla original.
        var renglones = await _db.LiquidacionesDetalle.AsNoTracking()
            .Where(d => d.IdLiquidacion == idLiquidacion)
            .OrderBy(d => d.Id)
            .ToListAsync(ct);

        var periodo = liquidacion.PeriodoMes is int mes && liquidacion.PeriodoAnio is int anio
            ? $"{Meses.Nombre(mes)}/{anio}"
            : liquidacion.Titulo ?? "";

        using var libro = new XLWorkbook();
        var hoja = libro.Worksheets.Add("Liquidación");

        hoja.Cell(1, 1).Value = $"NUMERO PRESTADOR OSECAC: {liquidacion.Prestador?.Nombre}";
        hoja.Cell(2, 1).Value = $"MES DE {periodo}";
        hoja.Cell(3, 1).Value = $"CUIT: {liquidacion.Prestador?.Cuit}";
        hoja.Range(1, 1, 3, 1).Style.Font.Bold = true;

        const int filaTitulos = 4;
        for (var c = 0; c < Columnas.Length; c++)
        {
            hoja.Cell(filaTitulos, c + 1).Value = Columnas[c];
        }
        var titulos = hoja.Range(filaTitulos, 1, filaTitulos, Columnas.Length);
        titulos.Style.Font.Bold = true;
        titulos.Style.Fill.BackgroundColor = XLColor.FromHtml("#DCE6F1");
        titulos.Style.Border.BottomBorder = XLBorderStyleValues.Thin;

        var fila = filaTitulos;
        foreach (var r in renglones)
        {
            fila++;
            hoja.Cell(fila, 1).Value = r.TipoDoc ?? "DNI";
            hoja.Cell(fila, 2).Value = r.NroDoc;
            hoja.Cell(fila, 3).Value = r.Beneficiario;
            if (r.Fecha is DateOnly fecha)
            {
                hoja.Cell(fila, 4).Value = fecha.ToDateTime(TimeOnly.MinValue);
            }
            hoja.Cell(fila, 5).Value = FormatearCodigo(r.IdCodigo);
            hoja.Cell(fila, 6).Value = r.Nombre;
            if (r.Cantidad is int cantidad)
            {
                hoja.Cell(fila, 7).Value = cantidad;
            }
            if (r.ValorUnitario is decimal valor)
            {
                hoja.Cell(fila, 8).Value = valor;
            }
        }

        if (fila > filaTitulos)
        {
            hoja.Range(filaTitulos + 1, 4, fila, 4).Style.DateFormat.Format = "dd/mm/yyyy";
            hoja.Range(filaTitulos + 1, 7, fila, 7).Style.NumberFormat.Format = "000";
            hoja.Range(filaTitulos + 1, 7, fila, 7).Style.Alignment.Horizontal = XLAlignmentHorizontalValues.Center;
        }

        fila++;
        hoja.Cell(fila, 1).Value = "Total:";
        hoja.Cell(fila, 8).Value = renglones.Sum(r => r.ValorUnitario ?? 0);
        hoja.Range(fila, 1, fila, Columnas.Length).Style.Font.Bold = true;
        hoja.Range(fila, 1, fila, Columnas.Length).Style.Border.TopBorder = XLBorderStyleValues.Thin;
        hoja.Range(filaTitulos + 1, 8, fila, 8).Style.NumberFormat.Format = FormatoImporte;

        hoja.Columns(1, Columnas.Length).AdjustToContents(filaTitulos, fila);
        hoja.Column(6).Width = Math.Min(hoja.Column(6).Width, 70);
        hoja.SheetView.FreezeRows(filaTitulos);
        hoja.PageSetup.PageOrientation = XLPageOrientation.Landscape;
        hoja.PageSetup.FitToPages(1, 0);
        hoja.PageSetup.SetRowsToRepeatAtTop(filaTitulos, filaTitulos);

        using var memoria = new MemoryStream();
        libro.SaveAs(memoria);

        var nombre = CaracteresInvalidos().Replace(
            $"Liquidacion {periodo.Replace('/', '-')} {liquidacion.Prestador?.Nombre}".Trim(), "");
        return new ArchivoGenerado(memoria.ToArray(), $"{nombre}.xlsx", TipoXlsx);
    }

    /// <summary>"420101" → "42 01 01". Otros códigos quedan como están.</summary>
    internal static string? FormatearCodigo(string? codigo)
    {
        codigo = codigo?.Trim();
        if (string.IsNullOrEmpty(codigo) || codigo.Length % 2 != 0 || !codigo.All(char.IsDigit))
        {
            return codigo;
        }

        return string.Join(' ', Enumerable.Range(0, codigo.Length / 2).Select(i => codigo.Substring(i * 2, 2)));
    }

    [GeneratedRegex(@"[\\/:*?""<>|]")]
    private static partial Regex CaracteresInvalidos();
}
