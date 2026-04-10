import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import { Order, OrderService } from '../types';

export const generateOrderPDF = (order: Order, serviceItems: OrderService[] = []) => {
  const doc = new jsPDF();
  const client = order.client || {
    full_name: order.client_full_name || order.client_name || 'N/A',
    organisation: order.client_organisation || '',
    phone: order.client_phone || ''
  };
  const items = serviceItems.length > 0 ? serviceItems : order.items || [];

  // Header
  doc.setFontSize(24);
  doc.setTextColor(234, 88, 12);
  doc.setFont('helvetica', 'bold');
  doc.text('A Designer\'s World', 24, 28);

  // Accent dots
  doc.setFillColor(234, 88, 12);
  doc.circle(18, 16, 2, 'F');
  doc.circle(24, 14, 1.5, 'F');
  doc.circle(30, 16, 2, 'F');

  // Order Number
  doc.setFontSize(12);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.text(`Order Number: ${order.id}`, 190, 28, { align: 'right' });

  // Separator Line
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.5);
  doc.line(20, 38, 190, 38);

  // Client Info
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  const clientLabel = `Client: ${client.organisation || client.full_name || 'N/A'}`;
  const clientDetail = client.organisation ? `(${client.full_name || 'N/A'})` : '';
  doc.text(clientLabel + (clientDetail ? ` ${clientDetail}` : ''), 20, 52);

  // Phone
  if (client.phone) {
    doc.setFont('helvetica', 'normal');
    doc.text(`Phone: ${client.phone}`, 20, 60);
  }

  // Due Date on the right
  doc.setFont('helvetica', 'bold');
  doc.text('Due Date:', 150, 52);
  doc.setFont('helvetica', 'normal');
  doc.text(`${order.due_date ? format(new Date(order.due_date), 'MMM d, yyyy') : 'N/A'}`, 190, 52, { align: 'right' });

  // Table data
  const tableData = items.map((item, index) => [
    index + 1,
    item.service_name || item.item || '-',
    item.description || item.narration || '-',
    item.rate?.toFixed?.(2) || '0.00',
    item.quantity || 0,
    item.unit_name || item.unit || '-',
    `${(item.amount || 0).toFixed(2)} INR`
  ]);

  autoTable(doc, {
    startY: 80,
    head: [['#', 'Item', 'Narration', 'Rate', 'Quantity', 'Unit', 'Amount']],
    body: tableData,
    theme: 'grid',
    headStyles: {
      fillColor: [62, 82, 140],
      textColor: [255, 255, 255],
      fontStyle: 'bold'
    },
    styles: {
      fontSize: 9,
      cellPadding: 3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240]
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 35 },
      2: { cellWidth: 55 },
      3: { cellWidth: 18, halign: 'right' },
      4: { cellWidth: 18, halign: 'center' },
      5: { cellWidth: 18, halign: 'center' },
      6: { cellWidth: 25, halign: 'right' }
    },
    margin: { left: 20, right: 20 }
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 90;
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);

  doc.setFont('helvetica', 'bold');
  doc.text('Total Amount:', 160, finalY + 10, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`${(order.amount || 0).toFixed(2)} INR`, 190, finalY + 10, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.text('Advance:', 160, finalY + 18, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`${(order.advance || 0).toFixed(2)} INR`, 190, finalY + 18, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.text('Balance:', 160, finalY + 26, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`${(order.balance || 0).toFixed(2)} INR`, 190, finalY + 26, { align: 'right' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('GST as applicable is extra', 105, finalY + 40, { align: 'center' });

  doc.save(`Order_${order.id}.pdf`);
};
