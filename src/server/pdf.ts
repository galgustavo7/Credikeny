import PDFDocument from 'pdfkit';
import { decryptPii } from './crypto.ts';
import type { Credito, Factura, Pago, Usuario } from './types.ts';

function formatMoney(value: number): string {
  return `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
}

function formatDate(iso?: string): string {
  if (!iso) return 'N/A';
  const date = new Date(iso);
  return date.toLocaleDateString('es-MX', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function generateInvoicePdfBuffer(
  credito: Credito,
  usuario: Usuario,
  factura: Factura | undefined,
  pagos: Pago[]
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margin: 48 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err) => reject(err));

    const invoiceNum = factura?.numero || credito.facturaNumero || `FAC-${credito.id.toUpperCase()}`;

    // Header band
    doc.rect(0, 0, doc.page.width, 96).fill('#0F172A');
    doc.fillColor('#FFFFFF').fontSize(20).font('Helvetica-Bold').text('CRÉDITOS POLLOS KENY', 48, 30);
    doc.fillColor('#CBD5E1').fontSize(10).font('Helvetica').text('Financiamiento Avícola y Porcícola', 48, 56);

    doc.fillColor('#F59E0B').fontSize(11).font('Helvetica-Bold').text('FACTURA DE CRÉDITO', 390, 32, { align: 'right', width: 174 });
    doc.fillColor('#FFFFFF').fontSize(14).font('Helvetica-Bold').text(invoiceNum, 390, 48, { align: 'right', width: 174 });

    doc.moveDown(3);

    // Borrower & Invoice metadata
    const topY = 122;
    doc.fillColor('#64748B').fontSize(9).font('Helvetica-Bold').text('EMPRENDEDOR / GRANJA', 48, topY);
    doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold').text(usuario.nombre, 48, topY + 15);
    const telefonoVisible = decryptPii(usuario.telefonoCifrado || usuario.telefono) || 'No especificado';
    doc.fillColor('#334155').fontSize(10).font('Helvetica')
      .text(usuario.granja || 'Unidad Productiva', 48, topY + 31)
      .text(`${usuario.email} · ${telefonoVisible}`, 48, topY + 45)
      .text(usuario.ubicacion || 'México', 48, topY + 59);

    doc.fillColor('#64748B').fontSize(9).font('Helvetica-Bold').text('DETALLES DE EMISIÓN', 350, topY);
    doc.fillColor('#334155').fontSize(10).font('Helvetica')
      .text(`Fecha de emisión: ${formatDate(factura?.emitidaEn || credito.fechaAprobacion || credito.fechaSolicitud)}`, 350, topY + 16)
      .text(`Vencimiento: ${credito.fechaVencimiento || 'Por definir'}`, 350, topY + 32)
      .text(`Plazo autorizado: ${credito.plazoMeses} meses`, 350, topY + 48)
      .text(`Estado actual: ${credito.estado}`, 350, topY + 64);

    // Divider
    doc.moveTo(48, 212).lineTo(564, 212).strokeColor('#E2E8F0').lineWidth(1).stroke();

    // Credit breakdown table
    const tableY = 232;
    doc.rect(48, tableY, 516, 28).fill('#F1F5F9');
    doc.fillColor('#334155').fontSize(9).font('Helvetica-Bold')
      .text('CONCEPTO', 60, tableY + 9)
      .text('CANTIDAD', 270, tableY + 9, { width: 80, align: 'right' })
      .text('TASA', 360, tableY + 9, { width: 70, align: 'right' })
      .text('IMPORTE', 440, tableY + 9, { width: 112, align: 'right' });

    const rowY = tableY + 38;
    const tipoLabel = credito.tipo === 'POLLOS' ? 'Lote Avícola (Pollos)' : 'Lote Porcícola (Cerdos)';
    doc.fillColor('#0F172A').fontSize(10).font('Helvetica-Bold').text(tipoLabel, 60, rowY);
    doc.fillColor('#475569').fontSize(9).font('Helvetica').text(credito.descripcion, 60, rowY + 15, { width: 205 });

    doc.fillColor('#0F172A').fontSize(10).font('Helvetica')
      .text(`${credito.cantidadAnimales} u.`, 270, rowY, { width: 80, align: 'right' })
      .text(`${credito.tasaInteres.toFixed(1)}%`, 360, rowY, { width: 70, align: 'right' })
      .text(formatMoney(credito.montoSolicitado), 440, rowY, { width: 112, align: 'right' });

    // Totals box
    const summaryY = rowY + 68;
    doc.moveTo(310, summaryY).lineTo(564, summaryY).strokeColor('#E2E8F0').stroke();

    const interes = Math.max(0, credito.totalPagar - credito.montoSolicitado);
    const saldoPendiente = Math.max(0, credito.totalPagar - credito.montoPagado);

    doc.fillColor('#475569').fontSize(10).font('Helvetica')
      .text('Capital principal:', 320, summaryY + 12)
      .text(formatMoney(credito.montoSolicitado), 440, summaryY + 12, { width: 112, align: 'right' })
      .text(`Interés (${credito.tasaInteres}%):`, 320, summaryY + 30)
      .text(formatMoney(interes), 440, summaryY + 30, { width: 112, align: 'right' })
      .text('Total del crédito:', 320, summaryY + 48)
      .text(formatMoney(credito.totalPagar), 440, summaryY + 48, { width: 112, align: 'right' })
      .text('Abonos recibidos:', 320, summaryY + 66)
      .text(`-${formatMoney(credito.montoPagado)}`, 440, summaryY + 66, { width: 112, align: 'right' });

    doc.rect(310, summaryY + 88, 254, 30).fill('#0F172A');
    doc.fillColor('#FFFFFF').fontSize(10).font('Helvetica-Bold')
      .text('SALDO PENDIENTE:', 322, summaryY + 98)
      .text(formatMoney(saldoPendiente), 440, summaryY + 98, { width: 112, align: 'right' });

    // Payment history if any
    if (pagos.length > 0) {
      const payY = summaryY + 142;
      doc.fillColor('#0F172A').fontSize(11).font('Helvetica-Bold').text('Historial de Pagos Registrados', 48, payY);
      let currentY = payY + 20;
      pagos.slice(0, 8).forEach((pago) => {
        doc.fillColor('#334155').fontSize(9).font('Helvetica')
          .text(`${formatDate(pago.fechaPago)} · ${pago.metodo} · Ref: ${pago.referencia}`, 48, currentY)
          .text(formatMoney(pago.monto), 440, currentY, { width: 112, align: 'right' });
        currentY += 16;
      });
    }

    // Footer
    doc.fillColor('#94A3B8').fontSize(8).font('Helvetica')
      .text(
        'Documento generado electrónicamente por Créditos Pollos Keny. Válido como comprobante de estado de cuenta y obligación crediticia.',
        48,
        doc.page.height - 60,
        { width: 516, align: 'center' }
      );

    doc.end();
  });
}
