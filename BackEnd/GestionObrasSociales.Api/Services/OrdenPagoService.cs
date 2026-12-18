using System.Globalization;
using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace GestionObrasSociales.Api.Services;

/// <summary>
/// Orden de pago en PDF del reintegro de un detalle de liquidación. La emite siempre la entidad configurada en
/// appsettings.json (sección "OrdenPago": Emisor y Cuit); el prestador de la liquidación figura en los datos.
/// Imputa el reintegro con débito a "Reintegros varios" y crédito al método de pago, y deja al pie lugar para
/// firma, aclaración y documento de quien recibe el pago.
/// </summary>
public class OrdenPagoService
{
    private const string TipoPdf = "application/pdf";
    private const string CuentaDebito = "Reintegros varios";

    private static readonly CultureInfo Argentina = CultureInfo.GetCultureInfo("es-AR");
    private static readonly string ColorPrincipal = "#1F3A5F";
    private static readonly string ColorSuave = "#EEF3F9";
    private static readonly string ColorBorde = "#CDD5DF";
    private static readonly string ColorTextoSecundario = "#5F6B7A";

    /// <summary>Logo del encabezado (Recursos/LogoCECDolores.jpg, se copia junto a la API). Sin el archivo, la orden sale sin logo.</summary>
    private static readonly byte[]? Logo = LeerLogo();

    private readonly AppDbContext _db;
    private readonly Emisor _emisor;

    public OrdenPagoService(AppDbContext db, IConfiguration configuracion)
    {
        _db = db;
        _emisor = new Emisor(
            configuracion["OrdenPago:Emisor"] ?? "Centro Empleados de Comercio Dolores",
            configuracion["OrdenPago:Cuit"]);
    }

    /// <summary>NoEncontrado si el detalle no existe en la liquidación; DatosInvalidos si no tiene importe reintegrado.</summary>
    public async Task<Resultado<ArchivoGenerado>> GenerarAsync(int idLiquidacion, int idRenglon, CancellationToken ct)
    {
        var renglon = await _db.LiquidacionesDetalle.AsNoTracking()
            .Include(d => d.Medico)
            .Include(d => d.MetodoPago)
            .FirstOrDefaultAsync(d => d.Id == idRenglon && d.IdLiquidacion == idLiquidacion, ct);
        if (renglon is null)
        {
            return new Resultado<ArchivoGenerado>(ResultadoOperacion.NoEncontrado);
        }

        if (renglon.Reintegrado is not > 0)
        {
            return new Resultado<ArchivoGenerado>(
                ResultadoOperacion.DatosInvalidos,
                Detalle: "El detalle no tiene importe reintegrado: cargá el importe reintegrado para emitir la orden de pago.");
        }

        var liquidacion = await _db.Liquidaciones.AsNoTracking()
            .Include(l => l.Prestador)
            .FirstAsync(l => l.Id == idLiquidacion, ct);

        var datos = new DatosOrden(renglon, liquidacion, _emisor, DateTime.Now);
        var pdf = Document.Create(documento => documento.Page(pagina => ArmarPagina(pagina, datos))).GeneratePdf();
        var nombre = $"Orden de pago {datos.Numero}.pdf";
        return new Resultado<ArchivoGenerado>(ResultadoOperacion.Ok, new ArchivoGenerado(pdf, nombre, TipoPdf));
    }

    private sealed record Emisor(string Nombre, string? Cuit);

    private sealed record DatosOrden(LiquidacionDetalle Renglon, Liquidacion Liquidacion, Emisor Emisor, DateTime Emision)
    {
        public string Numero => Renglon.Id.ToString("00000000");
        public decimal Reintegrado => Renglon.Reintegrado ?? 0;
        public string MetodoPago => Renglon.MetodoPago?.Nombre ?? "Sin especificar";

        public string Periodo => Liquidacion.PeriodoMes is int mes && Liquidacion.PeriodoAnio is int anio
            ? $"{Meses.Nombre(mes)}/{anio}"
            : Liquidacion.Titulo ?? "—";
    }

    private static void ArmarPagina(PageDescriptor pagina, DatosOrden d)
    {
        pagina.Size(PageSizes.A4);
        pagina.Margin(42);
        pagina.DefaultTextStyle(t => t.FontSize(9.5f).FontColor("#1D2733"));

        pagina.Header().Element(c => Encabezado(c, d));
        pagina.Content().PaddingTop(18).Element(c => Contenido(c, d));
        pagina.Footer().Element(c => Pie(c, d));
    }

    private static void Encabezado(IContainer contenedor, DatosOrden d)
    {
        contenedor.Column(columna =>
        {
            columna.Item().Row(fila =>
            {
                if (Logo is not null)
                {
                    fila.ConstantItem(92).PaddingRight(14).AlignMiddle().Image(Logo).FitWidth();
                }

                fila.RelativeItem().AlignMiddle().Column(emisor =>
                {
                    emisor.Item().Text(d.Emisor.Nombre)
                        .FontSize(16).Bold().FontColor(ColorPrincipal);
                    if (!string.IsNullOrWhiteSpace(d.Emisor.Cuit))
                    {
                        emisor.Item().PaddingTop(2).Text($"CUIT {d.Emisor.Cuit}").FontColor(ColorTextoSecundario);
                    }
                });

                fila.ConstantItem(190).Border(1).BorderColor(ColorPrincipal).Column(caja =>
                {
                    caja.Item().Background(ColorPrincipal).PaddingVertical(6).AlignCenter()
                        .Text("ORDEN DE PAGO").FontSize(13).Bold().FontColor(Colors.White).LetterSpacing(0.05f);
                    caja.Item().PaddingHorizontal(10).PaddingTop(6).Row(r =>
                    {
                        r.RelativeItem().Text("Número").FontColor(ColorTextoSecundario);
                        r.RelativeItem().AlignRight().Text(d.Numero).Bold();
                    });
                    caja.Item().PaddingHorizontal(10).PaddingVertical(6).Row(r =>
                    {
                        r.RelativeItem().Text("Fecha de emisión").FontColor(ColorTextoSecundario);
                        r.RelativeItem().AlignRight().Text(d.Emision.ToString("dd/MM/yyyy")).Bold();
                    });
                });
            });

            columna.Item().PaddingTop(12).LineHorizontal(1.5f).LineColor(ColorPrincipal);
        });
    }

    private static void Contenido(IContainer contenedor, DatosOrden d)
    {
        var r = d.Renglon;

        contenedor.Column(columna =>
        {
            columna.Spacing(16);

            // Datos generales
            columna.Item().Background(ColorSuave).Padding(10).Table(tabla =>
            {
                tabla.ColumnsDefinition(c =>
                {
                    c.RelativeColumn(2);
                    c.RelativeColumn(2);
                    c.RelativeColumn(1.4f);
                    c.RelativeColumn(1.4f);
                });
                Dato(tabla.Cell(), "Beneficiario", r.Beneficiario ?? "—");
                Dato(tabla.Cell(), "Médico", r.Medico?.Nombre ?? "—");
                Dato(tabla.Cell(), "Documento", $"{r.TipoDoc ?? "DNI"} {r.NroDoc}");
                Dato(tabla.Cell(), "Comprobante", r.NroComprobante?.ToString() ?? "—");
                Dato(tabla.Cell().PaddingTop(8), "Prestador", d.Liquidacion.Prestador?.Nombre ?? "—");
                Dato(tabla.Cell().PaddingTop(8), "Liquidación", d.Periodo);
                Dato(tabla.Cell().ColumnSpan(2).PaddingTop(8), "Método de pago", d.MetodoPago);
            });

            // Imputación contable
            columna.Item().Column(seccion =>
            {
                Titulo(seccion, "Imputación");
                seccion.Item().Table(tabla =>
                {
                    tabla.ColumnsDefinition(c =>
                    {
                        c.ConstantColumn(90);
                        c.RelativeColumn();
                        c.ConstantColumn(110);
                        c.ConstantColumn(110);
                    });
                    tabla.Header(h =>
                    {
                        CeldaTitulo(h.Cell(), "Movimiento");
                        CeldaTitulo(h.Cell(), "Cuenta");
                        CeldaTitulo(h.Cell(), "Débito", derecha: true);
                        CeldaTitulo(h.Cell(), "Crédito", derecha: true);
                    });
                    Celda(tabla.Cell(), "Débito a").Bold();
                    Celda(tabla.Cell(), CuentaDebito);
                    Celda(tabla.Cell(), Importe(d.Reintegrado), derecha: true);
                    Celda(tabla.Cell(), "", derecha: true);
                    Celda(tabla.Cell(), "Crédito a").Bold();
                    Celda(tabla.Cell(), d.MetodoPago);
                    Celda(tabla.Cell(), "", derecha: true);
                    Celda(tabla.Cell(), Importe(d.Reintegrado), derecha: true);
                });
            });

            // Práctica reintegrada
            columna.Item().Column(seccion =>
            {
                Titulo(seccion, $"Débito a {CuentaDebito}: práctica reintegrada");
                seccion.Item().Table(tabla =>
                {
                    tabla.ColumnsDefinition(c =>
                    {
                        c.ConstantColumn(62);
                        c.ConstantColumn(58);
                        c.RelativeColumn();
                        c.ConstantColumn(38);
                        c.ConstantColumn(80);
                        c.ConstantColumn(80);
                    });
                    tabla.Header(h =>
                    {
                        CeldaTitulo(h.Cell(), "Fecha");
                        CeldaTitulo(h.Cell(), "Código");
                        CeldaTitulo(h.Cell(), "Práctica");
                        CeldaTitulo(h.Cell(), "Cant.", derecha: true);
                        CeldaTitulo(h.Cell(), "Importe", derecha: true);
                        CeldaTitulo(h.Cell(), "Reintegrado", derecha: true);
                    });

                    var importePractica = r.Cantidad is int cantidad && r.ValorUnitario is decimal valor ? cantidad * valor : (decimal?)null;
                    Celda(tabla.Cell(), r.Fecha?.ToString("dd/MM/yyyy") ?? "—");
                    Celda(tabla.Cell(), LiquidacionExcelService.FormatearCodigo(r.IdCodigo) ?? "—");
                    tabla.Cell().BorderBottom(1).BorderColor(ColorBorde).PaddingVertical(6).PaddingHorizontal(4).Column(c =>
                    {
                        c.Item().Text(r.Nombre ?? "—");
                        c.Item().Text(r.TipoPrestacion == "INTERNACION" ? "Internación" : "Ambulatorio")
                            .FontSize(8).FontColor(ColorTextoSecundario);
                    });
                    Celda(tabla.Cell(), r.Cantidad?.ToString() ?? "—", derecha: true);
                    Celda(tabla.Cell(), importePractica is decimal i ? Importe(i) : "—", derecha: true);
                    Celda(tabla.Cell(), Importe(d.Reintegrado), derecha: true).Bold();
                });
            });

            // Total
            columna.Item().AlignRight().Width(250).Border(1).BorderColor(ColorPrincipal).Row(fila =>
            {
                fila.RelativeItem().Background(ColorPrincipal).PaddingVertical(8).PaddingHorizontal(10)
                    .Text("TOTAL REINTEGRADO").Bold().FontColor(Colors.White);
                fila.ConstantItem(115).PaddingVertical(8).PaddingHorizontal(10).AlignRight()
                    .Text(Importe(d.Reintegrado)).FontSize(12).Bold().FontColor(ColorPrincipal);
            });

            columna.Item().Text(t =>
            {
                t.Span("Recibí de conformidad la suma indicada en concepto de reintegro de la práctica detallada, mediante ")
                    .FontColor(ColorTextoSecundario);
                t.Span(d.MetodoPago.ToLower(Argentina)).FontColor(ColorTextoSecundario);
                t.Span(".").FontColor(ColorTextoSecundario);
            });

            // Firma
            columna.Item().PaddingTop(60).Row(fila =>
            {
                fila.Spacing(28);
                foreach (var rotulo in new[] { "Firma", "Aclaración", "Documento" })
                {
                    fila.RelativeItem().Column(c =>
                    {
                        c.Item().LineHorizontal(0.8f).LineColor("#7A8594");
                        c.Item().PaddingTop(4).AlignCenter().Text(rotulo).FontSize(9).FontColor(ColorTextoSecundario);
                    });
                }
            });
        });
    }

    private static void Pie(IContainer contenedor, DatosOrden d)
    {
        contenedor.BorderTop(0.5f).BorderColor(ColorBorde).PaddingTop(6).Row(fila =>
        {
            fila.RelativeItem().Text($"Orden de pago N° {d.Numero} · Emitida el {d.Emision:dd/MM/yyyy HH:mm}")
                .FontSize(8).FontColor(ColorTextoSecundario);
            fila.RelativeItem().AlignRight().Text(t =>
            {
                t.DefaultTextStyle(s => s.FontSize(8).FontColor(ColorTextoSecundario));
                t.Span("Página ");
                t.CurrentPageNumber();
                t.Span(" de ");
                t.TotalPages();
            });
        });
    }

    private static void Titulo(ColumnDescriptor seccion, string texto) =>
        seccion.Item().PaddingBottom(6).Text(texto.ToUpper(Argentina)).FontSize(9).Bold().FontColor(ColorPrincipal).LetterSpacing(0.04f);

    private static void Dato(IContainer celda, string rotulo, string valor) =>
        celda.Column(c =>
        {
            c.Item().Text(rotulo.ToUpper(Argentina)).FontSize(7.5f).FontColor(ColorTextoSecundario).LetterSpacing(0.04f);
            c.Item().PaddingTop(2).Text(valor).Bold();
        });

    private static void CeldaTitulo(IContainer celda, string texto, bool derecha = false)
    {
        var c = celda.Background(ColorSuave).BorderBottom(1).BorderColor(ColorPrincipal).PaddingVertical(5).PaddingHorizontal(4);
        (derecha ? c.AlignRight() : c).Text(texto).FontSize(8.5f).Bold().FontColor(ColorPrincipal);
    }

    private static TextBlockDescriptor Celda(IContainer celda, string texto, bool derecha = false)
    {
        var c = celda.BorderBottom(1).BorderColor(ColorBorde).PaddingVertical(6).PaddingHorizontal(4);
        return (derecha ? c.AlignRight() : c).Text(texto);
    }

    private static byte[]? LeerLogo()
    {
        var ruta = Path.Combine(AppContext.BaseDirectory, "Recursos", "LogoCECDolores.jpg");
        return File.Exists(ruta) ? File.ReadAllBytes(ruta) : null;
    }

    private static string Importe(decimal valor) => "$ " + valor.ToString("N2", Argentina);
}
