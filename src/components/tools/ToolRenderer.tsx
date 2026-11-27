import React from 'react';
import { getToolById } from '../../data/toolsCatalog';
import { QrTools } from './QrTools';
import { ImageTools } from './ImageTools';
import { PdfTools } from './PdfTools';
import { OfficeTools } from './OfficeTools';
import { WhatsappTools } from './WhatsappTools';
import { CalculatorTools } from './CalculatorTools';
import { TextTools } from './TextTools';
import { UtilityTools } from './UtilityTools';

export function ToolRenderer({ toolId }: { toolId: string }) {
  const tool = getToolById(toolId);
  if (!tool) return null;

  if (tool.id === 'img-to-qr') {
    return <QrTools tool={tool} />;
  }
  if (tool.id === 'jpg-to-pdf' || tool.id === 'png-to-pdf') {
    return <ImageTools tool={tool} />;
  }

  switch (tool.category) {
    case 'qr':
      return <QrTools tool={tool} />;
    case 'image':
      return <ImageTools tool={tool} />;
    case 'pdf':
      return <PdfTools tool={tool} />;
    case 'office':
      return <OfficeTools tool={tool} />;
    case 'whatsapp':
      return <WhatsappTools tool={tool} />;
    case 'calculator':
      return <CalculatorTools tool={tool} />;
    case 'text':
      return <TextTools tool={tool} />;
    case 'utility':
      return <UtilityTools tool={tool} />;
    default:
      return null;
  }
}
