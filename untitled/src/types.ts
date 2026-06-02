
export interface ValveSpecs {
  valveId: string;
  bodySize: string;
  portSize: string;
  trimDesign: string;
  trimType: string;
  ratingAndConnection: string;
  materialBody: string;
  materialTrim: string;
  materialStem: string;
  materialPacking: string;
  bonnetType: string;
  actuatorModelNo: string;
  mfgNo: string;
  pdfUrl?: string; // PDF 파일 접근 URL
  drawingImageUrl?: string; // 도면 이미지 접근 URL
}
