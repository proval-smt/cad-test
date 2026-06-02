/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */


import { useState, useMemo, useRef, useEffect } from 'react';
import { ValveSpecs } from './types';
import { Search, FileText, X, Upload, Loader2, LogIn, Database } from 'lucide-react';
import { db } from './firebase';
import { collection, getDocs, doc, setDoc, updateDoc } from 'firebase/firestore';
import { initAuth, googleSignIn, getAccessToken } from './auth';
import { User } from 'firebase/auth';

export default function App() {
  const [valves, setValves] = useState<ValveSpecs[]>([]);
  const [selectedValve, setSelectedValve] = useState<ValveSpecs | null>(null);
  const [filter, setFilter] = useState('');
  const [parsing, setParsing] = useState(false);
  const [drawingUploading, setDrawingUploading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [isManualFormOpen, setIsManualFormOpen] = useState(false);
  const [manualValve, setManualValve] = useState<Partial<ValveSpecs>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);
  const drawingInputRef = useRef<HTMLInputElement>(null);

  const handleManualSubmit = async () => {
    if (!manualValve.valveId) {
       alert("Valve ID는 필수입니다.");
       return;
    }
    const newValve: ValveSpecs = {
        valveId: manualValve.valveId || '',
        bodySize: manualValve.bodySize || 'N/A',
        portSize: manualValve.portSize || 'N/A',
        trimDesign: manualValve.trimDesign || 'N/A',
        trimType: manualValve.trimType || 'N/A',
        ratingAndConnection: manualValve.ratingAndConnection || 'N/A',
        materialBody: manualValve.materialBody || 'N/A',
        materialTrim: manualValve.materialTrim || 'N/A',
        materialStem: manualValve.materialStem || 'N/A',
        materialPacking: manualValve.materialPacking || 'N/A',
        bonnetType: manualValve.bonnetType || 'N/A',
        actuatorModelNo: manualValve.actuatorModelNo || 'N/A',
        mfgNo: manualValve.mfgNo || 'N/A',
    };

    await setDoc(doc(db, 'valves', newValve.valveId), newValve);
    setValves([...valves, newValve]);
    setIsManualFormOpen(false);
    setManualValve({});
    alert('등록되었습니다: ' + newValve.valveId);
  };

  useEffect(() => {
    const unsubscribe = initAuth(
      (u) => { setUser(u); setNeedsAuth(false); },
      () => { setUser(null); setNeedsAuth(true); }
    );
    
    const init = async () => {
      const querySnapshot = await getDocs(collection(db, 'valves'));
      const data = querySnapshot.docs.map(doc => doc.data() as ValveSpecs);
      setValves(data);
    };
    init();
    
    return () => unsubscribe();
  }, []);

  const filteredValves = useMemo(() => {
    return valves.filter(v => 
      v.valveId.toLowerCase().includes(filter.toLowerCase()) ||
      v.bodySize.toLowerCase().includes(filter.toLowerCase())
    );
  }, [filter, valves]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setParsing(true);
    const formData = new FormData();
    formData.append('pdf', file);

    try {
      const response = await fetch('/api/parse-pdf', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      console.log('Extracted specs:', data);
      
      // Save to Firebase
      const newValve: ValveSpecs = {
        valveId: `VLV-${Date.now().toString().slice(-4)}`,
        ...data,
      };

      await setDoc(doc(db, 'valves', newValve.valveId), newValve);
      
      setValves([...valves, newValve]);
      setSelectedValve(newValve); // Select the new valve automatically
      alert('분석 완료 및 등록되었습니다: ' + newValve.valveId);
    } catch (error) {
      console.error(error);
      alert('Failed to parse PDF');
    } finally {
      setParsing(false);
    }
  };

  const handleSyncToSheets = async () => {
    const token = await getAccessToken();
    if (!token) return;

    try {
      const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ properties: { title: 'Valve Database' } })
      });
      const sheet = await res.json();
      
      const values = [
          Object.keys(valves[0]),
          ...valves.map(v => Object.values(v))
      ];

      await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheet.spreadsheetId}/values/Sheet1!A1?valueInputOption=RAW`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ values })
      });
      
      alert('Spreadsheet created: ' + sheet.spreadsheetUrl);
    } catch (e) {
      console.error(e);
      alert('Failed to sync to sheets');
    }
  };

  const handleDownloadCSV = () => {
    if (valves.length === 0) return;
    
    // Create CSV content
    const headers = Object.keys(valves[0]).join(',');
    const rows = valves.map(v => Object.values(v).join(',')).join('\n');
    const csvContent = `${headers}\n${rows}`;
    
    // Create a blob and download
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'valves_data.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const handleDrawingUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedValve) return;

    setDrawingUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const response = await fetch('/api/upload-drawing', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      
      // Update the selected valve and the valve in the list
      const updatedValve = { ...selectedValve, drawingImageUrl: data.imageUrl };
      
      await updateDoc(doc(db, 'valves', updatedValve.valveId), {
        drawingImageUrl: data.imageUrl
      });
      
      setSelectedValve(updatedValve);
      setValves(valves.map(v => v.valveId === updatedValve.valveId ? updatedValve : v));
      
      alert('도면 이미지가 업로드되었습니다.');
    } catch (error) {
      console.error(error);
      alert('Failed to upload drawing');
    } finally {
      setDrawingUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans text-gray-900">
      <header className="bg-white border-b border-gray-200 p-4 sticky top-0 z-10 flex justify-between items-center">
        <h1 className="text-xl font-bold">밸브 사양 및 도면 관리 시스템</h1>
        <div className="flex gap-2">
          <button 
            onClick={() => setIsManualFormOpen(true)}
            className="flex items-center gap-2 bg-purple-600 text-white px-4 py-2 rounded hover:bg-purple-700"
          >
            <Database size={18} />
            데이터 직접 입력
          </button>
          {needsAuth ? (
            <button 
              onClick={() => googleSignIn()}
              className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded hover:bg-red-700"
            >
              <LogIn size={18} />
              Sign in with Google
            </button>
          ) : (
            <button 
              onClick={handleSyncToSheets}
              className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
            >
              <Database size={18} />
              Google Sheets로 동기화
            </button>
          )}
          <button 
            onClick={handleDownloadCSV}
            className="flex items-center gap-2 bg-gray-600 text-white px-4 py-2 rounded hover:bg-gray-700"
          >
            <FileText size={18} />
            CSV 다운로드
          </button>
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
            disabled={parsing}
          >
            {parsing ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
            {parsing ? '분석 중...' : 'Data Sheet 도면 업로드'}
          </button>
        </div>
        <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".pdf" className="hidden" />
      </header>

      <main className="flex-1 overflow-hidden flex flex-col md:flex-row">
        {isManualFormOpen ? (
          <section className="flex-1 overflow-y-auto p-4 bg-white">
            <h2 className="font-bold text-lg mb-4 flex justify-between">
              데이터 직접 입력
              <button onClick={() => setIsManualFormOpen(false)} className="text-gray-500 hover:text-gray-800"><X /></button>
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(Object.keys({}) as Array<keyof ValveSpecs>).map((key) => null)} {/* Just a dummy to get keys if needed, but I have the keys */}
              {['valveId', 'mfgNo', 'bodySize', 'portSize', 'trimDesign', 'trimType', 'ratingAndConnection', 'materialBody', 'materialTrim', 'materialStem', 'materialPacking', 'bonnetType', 'actuatorModelNo'].map((key) => (
                <div key={key}>
                  <label className="block text-sm font-medium text-gray-700 capitalize">{key.replace(/([A-Z])/g, ' $1')}</label>
                  <input
                    type="text"
                    className="w-full p-2 border border-gray-300 rounded"
                    value={manualValve[key as keyof ValveSpecs] || ''}
                    onChange={(e) => setManualValve({...manualValve, [key]: e.target.value})}
                  />
                </div>
              ))}
            </div>
            <button 
              onClick={handleManualSubmit}
              className="mt-4 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
            >
              저장하기
            </button>
          </section>
        ) : (
          <section className={`flex-1 overflow-y-auto p-4 ${selectedValve ? 'hidden md:block md:w-1/3' : 'w-full'}`}>
          <div className="relative mb-4">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
            <input
              type="text"
              placeholder="밸브 ID 또는 Body Size로 검색..."
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 outline-none"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-100 sticky top-0">
              <tr>
                <th className="p-2 text-left">Valve ID (Mfg No)</th>
                <th className="p-2 text-left">Body Size</th>
                <th className="p-2 text-left">Material</th>
              </tr>
            </thead>
            <tbody>
              {filteredValves.map(valve => (
                <tr 
                  key={valve.valveId} 
                  onClick={() => setSelectedValve(valve)}
                  className="border-b hover:bg-blue-50 cursor-pointer"
                >
                  <td className="p-2 font-medium text-blue-600">{valve.valveId} ({valve.mfgNo})</td>
                  <td className="p-2">{valve.bodySize}</td>
                  <td className="p-2">{valve.materialBody}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        )}

        {selectedValve && (
          <section className="flex-1 bg-white border-l border-gray-200 flex flex-col h-full md:w-2/3">
            <div className="p-4 border-b flex justify-between items-center bg-gray-50">
              <h2 className="font-bold">상세 사양: {selectedValve.valveId} ({selectedValve.mfgNo})</h2>
              <button onClick={() => setSelectedValve(null)} className="p-1 hover:bg-gray-200 rounded">
                <X size={20} />
              </button>
            </div>
            
            <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                <h3 className="font-semibold text-gray-700 border-b pb-1 mb-2">11대 핵심 스펙</h3>
                {Object.entries(selectedValve).filter(([k]) => k !== 'pdfUrl' && k !== 'drawingImageUrl' && k !== 'valveId').map(([key, value]) => (
                  <div key={key} className="grid grid-cols-2 gap-2 text-sm border-b pb-1">
                    <span className="text-gray-500 capitalize">{key.replace(/([A-Z])/g, ' $1')}</span>
                    <span className="font-medium text-gray-900">{value}</span>
                  </div>
                ))}
                
                <div className="pt-4">
                  <button 
                      onClick={() => drawingInputRef.current?.click()}
                      className="flex items-center gap-2 bg-green-600 text-white px-3 py-1 rounded text-sm hover:bg-green-700"
                      disabled={drawingUploading}
                    >
                      {drawingUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                      {drawingUploading ? '업로드 중...' : '도면 이미지 업로드'}
                    </button>
                    <input type="file" ref={drawingInputRef} onChange={handleDrawingUpload} accept="image/*" className="hidden" />
                </div>
              </div>
              <div className="flex-[2] border-t lg:border-t-0 lg:border-l border-gray-200 bg-gray-100 p-2">
                {selectedValve.pdfUrl && (
                  <div className="w-full h-1/2 bg-white shadow-inner rounded overflow-hidden mb-2">
                    <iframe src={selectedValve.pdfUrl} className="w-full h-full" title="도면 PDF" />
                  </div>
                )}
                {selectedValve.drawingImageUrl ? (
                   <div className="w-full h-1/2 bg-white shadow-inner rounded overflow-hidden">
                     <img src={selectedValve.drawingImageUrl} className="w-full h-full object-contain" alt="도면 이미지" />
                   </div>
                ) : (
                  <div className="flex items-center justify-center p-4 h-1/2 text-gray-500 border-2 border-dashed border-gray-300 rounded">
                    등록된 도면 이미지가 없습니다.
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

