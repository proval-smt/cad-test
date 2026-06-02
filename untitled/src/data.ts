
import { ValveSpecs } from './types';

export const mockValves: ValveSpecs[] = [
  {
    valveId: 'VLV-001',
    bodySize: '2 inch',
    portSize: '1.5 inch',
    trimDesign: 'Equal Percentage',
    trimType: 'Plug',
    ratingAndConnection: '300LB RF',
    materialBody: 'A216 WCB',
    materialTrim: '316SS',
    materialStem: '316SS',
    materialPacking: 'PTFE',
    bonnetType: 'Standard',
    actuatorModelNo: 'ACT-900',
    pdfUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
  },
  {
    valveId: 'VLV-002',
    bodySize: '4 inch',
    portSize: '3 inch',
    trimDesign: 'Linear',
    trimType: 'Cage',
    ratingAndConnection: '150LB RF',
    materialBody: 'CF8M',
    materialTrim: 'Stellite',
    materialStem: 'F6A',
    materialPacking: 'Graphite',
    bonnetType: 'Extended',
    actuatorModelNo: 'ACT-500',
    pdfUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf'
  }
];
