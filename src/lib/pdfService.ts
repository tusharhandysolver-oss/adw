import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { format } from 'date-fns';
import { Order } from '../types';

export const generateOrderPDF = (order: Order) => {
  const doc = new jsPDF();
  const client = order.client;

  // Header
  // Logo Text
  doc.setFontSize(24);
  doc.setTextColor(243, 145, 114); // Coral/Orange color from screenshot
  doc.setFont('helvetica', 'bold');
  doc.text('A Designer\'s World', 20, 30);

  // Order Number
  doc.setFontSize(14);
  doc.setTextColor(100, 116, 139); // Slate-500
  doc.setFont('helvetica', 'bold');
  doc.text(`Order Number: ${order.id}`, 190, 30, { align: 'right' });

  // Separator Line
  doc.setDrawColor(203, 213, 225); // Slate-300
  doc.setLineWidth(0.5);
  doc.line(20, 40, 190, 40);

  // Client Info
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59); // Slate-800
  doc.setFont('helvetica', 'bold');
  doc.text('Client:', 20, 55);
  doc.setFont('helvetica', 'normal');
  doc.text(`${client?.organisation || ''} (${client?.full_name || 'N/A'})`, 35, 55);

  doc.setFont('helvetica', 'bold');
  doc.text('Phone Number:', 20, 65);
  doc.setFont('helvetica', 'normal');
  doc.text(`${client?.phone || 'N/A'}`, 50, 65);

  // Due Date on the right
  doc.setFont('helvetica', 'bold');
  doc.text('Due Date:', 150, 55);
  doc.setFont('helvetica', 'normal');
  doc.text(`${order.due_date ? format(new Date(order.due_date), 'MMM d, yyyy') : 'N/A'}`, 170, 55);

  // Items Table
  const tableData = order.items.map((item, index) => [
    index + 1,
    item.item,
    item.narration,
    item.rate.toFixed(2),
    item.quantity,
    item.unit || '-',
    `${item.amount.toFixed(2)} INR`
  ]);

  autoTable(doc, {
    startY: 75,
    head: [['#', 'Item', 'Narration', 'Rate', 'Quantity', 'Unit', 'Amount']],
    body: tableData,
    theme: 'grid',
    headStyles: { 
      fillColor: [255, 255, 255], 
      textColor: [30, 41, 59], 
      fontStyle: 'bold',
      lineWidth: 0.1,
      lineColor: [30, 41, 59]
    },
    styles: { 
      fontSize: 9, 
      cellPadding: 3,
      textColor: [30, 41, 59],
      lineColor: [30, 41, 59],
      lineWidth: 0.1
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 30 },
      2: { cellWidth: 70 },
      3: { cellWidth: 20, halign: 'right' },
      4: { cellWidth: 20, halign: 'center' },
      5: { cellWidth: 15, halign: 'center' },
      6: { cellWidth: 25, halign: 'right' },
    },
    margin: { left: 20, right: 20 }
  });

  // Summary
  const finalY = (doc as any).lastAutoTable.finalY + 10;
  doc.setFontSize(11);
  doc.setTextColor(30, 41, 59);
  
  doc.setFont('helvetica', 'bold');
  doc.text('Total Amount:', 160, finalY, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`${order.amount.toFixed(2)} INR`, 190, finalY, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.text('Advance:', 160, finalY + 8, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`${order.advance.toFixed(2)} INR`, 190, finalY + 8, { align: 'right' });
  
  doc.setFont('helvetica', 'bold');
  doc.text('Balance:', 160, finalY + 16, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.text(`${order.balance.toFixed(2)} INR`, 190, finalY + 16, { align: 'right' });

  // Footer
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('GST as applicable is extra', 105, finalY + 30, { align: 'center' });

  doc.save(`Order_${order.id}.pdf`);
};
