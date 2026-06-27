// import { useState } from "react";
// import * as XLSX from "xlsx";

import { useState } from "react";
import * as XLSX from "xlsx";
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: import.meta.env.VITE_GEMINI_API_KEY,
});

const MARKETPLACES = [
  { code: "US", label: "United States" }, { code: "CA", label: "Canada" }, { code: "UK", label: "United Kingdom" },
  { code: "DE", label: "Germany" }, { code: "FR", label: "France" }, { code: "IT", label: "Italy" }, { code: "ES", label: "Spain" },
  { code: "NL", label: "Netherlands" }, { code: "PL", label: "Poland" }, { code: "SE", label: "Sweden" }, { code: "BE", label: "Belgium" },
  { code: "JP", label: "Japan" }, { code: "AU", label: "Australia" }, { code: "IN", label: "India" }, { code: "MX", label: "Mexico" },
  { code: "BR", label: "Brazil" }, { code: "AE", label: "UAE" }, { code: "SA", label: "Saudi Arabia" }, { code: "EG", label: "Egypt" },
  { code: "TR", label: "Turkey" }, { code: "SG", label: "Singapore" }, { code: "NG", label: "Nigeria" }, { code: "ZA", label: "South Africa" },
];

function byteLength(str) { return new TextEncoder().encode(str).length; }

async function callGemini(prompt) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    return response.text || "";
  } catch (error) {
    console.error(error);
    return "";
  }
}

async function generateKeywords(asin, title, marketplace) {
  const lang = { FR: "French", DE: "German", IT: "Italian", ES: "Spanish", JP: "Japanese", BR: "Portuguese", MX: "Spanish", NL: "Dutch", PL: "Polish", SE: "Swedish", BE: "French", AE: "Arabic", SA: "Arabic", EG: "Arabic", TR: "Turkish", SG: "English", NG: "English", ZA: "English" }[marketplace] || "English";
  const raw = await callGemini(`Generate optimized Amazon keywords for ASIN ${asin}, Product: ${title}. Language: ${lang}. Rules: lowercase, no punctuation, space-separated, max 249 bytes, no brands/profanity/stop-words. Output ONLY keywords.`, 500);
  const words = raw.split(" ");
  let result = [], bytes = 0;
  for (const w of words) { const b = byteLength(w); if (bytes + (result.length > 0 ? 1 : 0) + b <= 249) { result.push(w); bytes += (result.length > 1 ? 1 : 0) + b; } else break; }
  return result.join(" ");
}

const inputStyle = { background: "#0a111a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 7, color: "#e8edf2", fontSize: 13, padding: "8px 10px", outline: "none", width: "100%", boxSizing: "border-box" };
const cardStyle = { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 12, padding: "16px 18px", marginBottom: 12 };
const labelStyle = { fontSize: 11, fontWeight: 600, color: "#8fa3b8", textTransform: "uppercase", letterSpacing: "0.6px", display: "block", marginBottom: 7 };

export default function App() {
  const [marketplace, setMarketplace] = useState("US");
  const [asinText, setAsinText] = useState("");
  const [titleText, setTitleText] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [detectedLangs, setDetectedLangs] = useState([]);
  const [byteInput, setByteInput] = useState("");
  const [uploadedFile, setUploadedFile] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [telegramToken, setTelegramToken] = useState("8905760995:AAE_l71tvZENgRCrWWQzuZgeoW687lEUqJ0");
  const [telegramChatId, setTelegramChatId] = useState("1969966825");
  const [telegramStatus, setTelegramStatus] = useState("");
  const [transInput, setTransInput] = useState("");
  const [transOutput, setTransOutput] = useState("");
  const [transFromLang, setTransFromLang] = useState("auto");
  const [transToLang, setTransToLang] = useState("English");
  const [transLoading, setTransLoading] = useState(false);
  const [excelConverterFile, setExcelConverterFile] = useState(null);
  const [excelConverterMarketplace, setExcelConverterMarketplace] = useState("");
  const [excelConverting, setExcelConverting] = useState(false);
  const [extractedData, setExtractedData] = useState("");
  const [extracting, setExtracting] = useState(false);

  const TRANS_LANGS = ["English", "Spanish", "French", "German", "Italian", "Portuguese", "Dutch", "Polish", "Swedish", "Turkish", "Arabic", "Hindi", "Japanese", "Chinese", "Korean", "Russian", "Greek"];
  const MAX_ASINS = 50;

  const detectLanguage = (text) => {
    const lines = text.split(/\n/).map(s => s.trim()).filter(Boolean);
    const detected = lines.map(() => ({ lang: "English", flag: "🇬🇧", color: "#81ecec" }));
    setDetectedLangs(detected);
  };

  const calcBytes = (text) => new TextEncoder().encode(text).length;
  const calcChars = (text) => [...text].length;
  const calcWords = (text) => text.trim() ? text.trim().split(/\s+/).length : 0;

  const parseRows = () => {
    const asins = asinText.split(/\n/).map(s => s.trim()).filter(Boolean);
    const titles = titleText.split(/\n/).map(s => s.trim());
    return asins.map((asin, i) => ({ asin: asin.toUpperCase(), title: titles[i] || "" }))
      .filter(r => r.asin.match(/^[A-Z0-9]{10}$/) && r.title)
      .slice(0, MAX_ASINS);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploadError("");
    const ext = file.name.split(".").pop().toLowerCase();
    const processData = (data) => {
      const start = data[0] && String(data[0][0]).toLowerCase().includes("asin") ? 1 : 0;
      const rows = data.slice(start).filter(r => r && r[0]);
      if (!rows.length) { setUploadError("No valid rows."); return; }
      setAsinText(rows.map(r => String(r[0] || "").trim()).join("\n"));
      setTitleText(rows.map(r => String(r[1] || "").trim()).join("\n"));
      detectLanguage(rows.map(r => String(r[1] || "").trim()).join("\n"));
      setUploadedFile(file.name);
    };
    if (ext === "csv") {
      const reader = new FileReader();
      reader.onload = (ev) => { const lines = ev.target.result.split(/\r?\n/).filter(Boolean); processData(lines.map(l => l.split(",").map(c => c.replace(/^"|"$/g, "").trim()))); };
      reader.readAsText(file);
    } else if (["xlsx", "xls"].includes(ext)) {
      const reader = new FileReader();
      reader.onload = (ev) => { try { const wb = XLSX.read(new Uint8Array(ev.target.result), { type: "array" }); const ws = wb.Sheets[wb.SheetNames[0]]; processData(XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" })); } catch { setUploadError("Error reading file."); } };
      reader.readAsArrayBuffer(file);
    }
    e.target.value = "";
  };

  const handleGenerate = async () => {
    const valid = parseRows();
    if (!valid.length) { setError("Enter valid ASINs and titles."); return; }
    setError(""); setLoading(true); setDone(false); setResults([]);
    const allResults = [];
    for (let i = 0; i < valid.length; i++) {
      const { asin, title } = valid[i];
      try {
        setProgress(`[${i + 1}/${valid.length}] Generating...`);
        const keywords = await generateKeywords(asin, title, marketplace);
        allResults.push({ asin, marketplace, title, keywords, charCount: byteLength(keywords) });
      } catch (err) {
        allResults.push({ asin, marketplace, title, keywords: "Error", charCount: 0 });
      }
    }
    setResults(allResults); setLoading(false); setProgress(""); setDone(true);
  };

  const handleTranslate = async () => {
    if (!transInput.trim()) return;
    setTransLoading(true); setTransOutput("");
    try {
      const fromLabel = transFromLang === "auto" ? "auto-detect and" : `from ${transFromLang} and`;
      const result = await callGemini(`Translate ${fromLabel} translate to ${transToLang}:\n${transInput}\n\nOutput ONLY translated text.`, 500);
      setTransOutput(result);
    } catch { setTransOutput("Error translating."); }
    setTransLoading(false);
  };

  const exportExcel = (results, marketplace) => {
    const wb = XLSX.utils.book_new();
    const wsKw = XLSX.utils.aoa_to_sheet([
      ["ASINs", "Marketplace", "Keywords", "Bytes", "Feedback", "Comment"],
      ...results.map(r => [r.asin, r.marketplace, r.keywords, r.charCount, "", ""]),
    ]);
    XLSX.utils.book_append_sheet(wb, wsKw, "Keywords");
    const filename = `keywords_${Date.now()}.xlsx`;
    const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([wbout], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); document.body.removeChild(a); }, 1000);
  };

  const validCount = parseRows().length;
  const asinLines = asinText.split(/\n/).filter(Boolean).length;
  const titleLines = titleText.split(/\n/).filter(Boolean).length;

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #0f1923 0%, #1a2d40 100%)", fontFamily: "'Inter', -apple-system, sans-serif", color: "#e8edf2", padding: "24px 16px" }}>
      <div style={{ maxWidth: 820, margin: "0 auto" }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>🔍 Amazon Keyword Generator</h1>
        <h2 style={{ fontSize: 16, fontWeight: 600, color: "#FF9900", marginBottom: 2 }}>Keyword Search Optimization</h2>
        <p style={{ fontSize: 13, color: "#8fa3b8", marginBottom: 16 }}>AI-powered · 23 Marketplaces · All Features</p>

        <div style={cardStyle}>
          <label style={labelStyle}>Marketplace</label>
          <select value={marketplace} onChange={e => setMarketplace(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
            {MARKETPLACES.map(m => <option key={m.code} value={m.code}>{m.label} ({m.code})</option>)}
          </select>
        </div>

        <div style={cardStyle}>
          <label style={labelStyle}>📁 Upload File</label>
          <input id="fileInput" type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} style={{ display: "none" }} />
          <button onClick={() => document.getElementById("fileInput").click()} style={{ background: "linear-gradient(135deg, #FF9900, #FF6600)", color: "#fff", padding: "8px 18px", fontSize: 13, fontWeight: 600, border: "none", borderRadius: 7, cursor: "pointer" }}>📁 Choose File</button>
          {uploadedFile && <span style={{ marginLeft: 10, fontSize: 12, color: "#44cc88" }}>✓ {uploadedFile}</span>}
          {uploadError && <div style={{ marginTop: 8, fontSize: 12, color: "#ff8080" }}>⚠ {uploadError}</div>}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <label style={{...labelStyle, marginBottom: 0}}>ASINs</label>
              <button onClick={() => { const lines = asinText.split(/\n/).map(s => s.trim()).filter(Boolean); setAsinText(lines.map(l => l.replace(/,+$/, "") + ",").join("\n")); }} style={{ background: "rgba(255,153,0,0.15)", border: "1px solid rgba(255,153,0,0.4)", borderRadius: 5, color: "#FF9900", fontSize: 11, fontWeight: 700, padding: "2px 8px", cursor: "pointer" }}>+ Comma</button>
            </div>
            <div style={{ display: "flex", gap: 0 }}>
              <div style={{ background: "rgba(255,255,255,0.03)", borderRadius: "7px 0 0 7px", border: "1px solid rgba(255,255,255,0.1)", borderRight: "none", padding: "8px 6px", minWidth: 32, textAlign: "right", fontFamily: "monospace", fontSize: 13, lineHeight: 1.8, color: "#ffffff", overflowY: "hidden" }}>
                {(asinText || "").split("\n").map((_, i) => <div key={i}>{i + 1}</div>)}
              </div>
              <textarea value={asinText} onChange={e => setAsinText(e.target.value)} placeholder="One per line" rows={6} style={{ ...inputStyle, borderRadius: "0 7px 7px 0", borderLeft: "none" }} />
            </div>
            <div style={{ marginTop: 5, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 11, color: "#556677" }}>10 chars</span>
              {asinLines > 0 && <span style={{ background: "rgba(255,153,0,0.15)", color: "#FF9900", padding: "1px 9px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>{asinLines}</span>}
            </div>
          </div>

          <div style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <label style={{...labelStyle, marginBottom: 0}}>Product Titles</label>
              <button onClick={() => { const lines = titleText.split(/\n/).map(s => s.trim()).filter(Boolean); setTitleText(lines.map(l => l.replace(/,+$/, "") + ",").join("\n")); }} style={{ background: "rgba(255,153,0,0.15)", border: "1px solid rgba(255,153,0,0.4)", borderRadius: 5, color: "#FF9900", fontSize: 11, fontWeight: 700, padding: "2px 8px", cursor: "pointer" }}>+ Comma</button>
            </div>
            <div style={{ display: "flex", gap: 0 }}>
              <div style={{ background: "rgba(255,255,255,0.03)", borderRadius: "7px 0 0 7px", border: "1px solid rgba(255,255,255,0.1)", borderRight: "none", padding: "8px 6px", minWidth: 32, textAlign: "right", fontFamily: "monospace", fontSize: 13, lineHeight: 1.8, color: "#ffffff", overflowY: "hidden" }}>
                {(titleText || "").split("\n").map((_, i) => <div key={i}>{i + 1}</div>)}
              </div>
              <textarea value={titleText} onChange={e => { setTitleText(e.target.value); detectLanguage(e.target.value); }} placeholder="One per line" rows={6} style={{ ...inputStyle, borderRadius: "0 7px 7px 0", borderLeft: "none" }} />
            </div>
            {titleLines > 0 && <div style={{ marginTop: 5, textAlign: "right" }}><span style={{ background: "rgba(255,153,0,0.15)", color: "#FF9900", padding: "1px 9px", borderRadius: 20, fontSize: 11, fontWeight: 700 }}>{titleLines}</span></div>}
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginBottom: 12 }}>
          <button onClick={handleGenerate} disabled={loading} style={{ flex: 1, padding: "13px", background: loading ? "rgba(255,153,0,0.3)" : "linear-gradient(135deg, #FF9900, #FF6600)", border: "none", borderRadius: 9, color: "#fff", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>
            {loading ? "⏳ Generating..." : `🚀 Generate (${validCount})`}
          </button>
          <button onClick={() => { setAsinText(""); setTitleText(""); setResults([]); }} style={{ padding: "13px 20px", background: "none", border: "1px solid rgba(255,80,80,0.3)", borderRadius: 9, color: "#ff8080", cursor: "pointer", fontWeight: 600 }}>Clear</button>
        </div>

        {error && <div style={{ background: "rgba(255,80,80,0.1)", padding: "10px 14px", borderRadius: 8, marginBottom: 12, color: "#ff8080", fontSize: 13 }}>{error}</div>}
        {progress && <div style={{ textAlign: "center", color: "#FF9900", marginBottom: 12 }}>{progress}</div>}

        {done && results.length > 0 && (
          <div style={{ marginTop: 24 }}>
            {results.map((r, i) => (
              <div key={i} style={{ ...cardStyle, marginBottom: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: 8 }}>
                  <div>
                    <span style={{ background: "rgba(255,153,0,0.15)", color: "#FF9900", padding: "2px 8px", borderRadius: 4, fontSize: 12, fontWeight: 700, marginRight: 8 }}>{r.asin}</span>
                    <span style={{ color: "#8fa3b8", fontSize: 12 }}>{r.marketplace}</span>
                  </div>
                  <span style={{ fontSize: 11, fontWeight: 600, color: r.charCount > 239 ? "#ffcc44" : "#44cc88" }}>{r.charCount}/249 bytes</span>
                </div>
                <div style={{ background: "#0a111a", padding: "10px 12px", borderRadius: 6, fontSize: 13, color: "#c8ddf0", wordBreak: "break-word" }}>{r.keywords}</div>
              </div>
            ))}
            <button onClick={() => exportExcel(results, marketplace)} style={{ width: "100%", padding: "12px", background: "linear-gradient(135deg, #1a6e33, #27a049)", border: "none", borderRadius: 9, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
              ⬇ Download Excel
            </button>
          </div>
        )}

        <div style={{ marginTop: 32 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>🔍 Language Detector</h2>
            {detectedLangs.length > 0 && <button onClick={() => setDetectedLangs([])} style={{ background: "none", border: "none", color: "#556677", fontSize: 11, cursor: "pointer" }}>✕ Clear</button>}
          </div>
          {detectedLangs.length > 0 ? (
            <div style={{ ...cardStyle }}>
              {detectedLangs.map((d, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, background: "rgba(255,255,255,0.03)", padding: "6px 10px", borderRadius: 6 }}>
                  <span style={{ fontSize: 11, color: "#556677", minWidth: 20 }}>{i + 1}.</span>
                  <span style={{ background: `${d.color}22`, border: `1px solid ${d.color}55`, borderRadius: 4, padding: "2px 9px", color: d.color, fontWeight: 700, fontSize: 11 }}>{d.flag} {d.lang}</span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ ...cardStyle, textAlign: "center", color: "#3a5068" }}>Enter product titles to detect languages</div>
          )}
        </div>

        <div style={{ marginTop: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>📊 Text Statistics</h2>
            {byteInput && <button onClick={() => setByteInput("")} style={{ background: "none", border: "none", color: "#556677", fontSize: 11, cursor: "pointer" }}>✕ Clear</button>}
          </div>
          <input value={byteInput} onChange={e => setByteInput(e.target.value)} placeholder="Paste text here..." style={{ ...inputStyle, marginBottom: 10 }} rows={3} />
          {byteInput && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
              <div style={{ background: "rgba(76,175,80,0.1)", padding: "10px", borderRadius: 6, textAlign: "center" }}>
                <div style={{ fontSize: 11, color: "#556677", fontWeight: 600 }}>Bytes</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#4caf50" }}>{calcBytes(byteInput)}</div>
              </div>
              <div style={{ background: "rgba(76,175,80,0.1)", padding: "10px", borderRadius: 6, textAlign: "center" }}>
                <div style={{ fontSize: 11, color: "#556677", fontWeight: 600 }}>Chars</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#4caf50" }}>{calcChars(byteInput)}</div>
              </div>
              <div style={{ background: "rgba(76,175,80,0.1)", padding: "10px", borderRadius: 6, textAlign: "center" }}>
                <div style={{ fontSize: 11, color: "#556677", fontWeight: 600 }}>Words</div>
                <div style={{ fontSize: 18, fontWeight: 700, color: "#4caf50" }}>{calcWords(byteInput)}</div>
              </div>
            </div>
          )}
        </div>

        <div style={{ marginTop: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>🌐 Translator</h2>
            {(transInput || transOutput) && <button onClick={() => { setTransInput(""); setTransOutput(""); }} style={{ background: "none", border: "none", color: "#556677", fontSize: 11, cursor: "pointer" }}>✕ Clear</button>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
            <div><select value={transFromLang} onChange={e => setTransFromLang(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
              <option value="auto">🔍 Auto Detect</option>
              {TRANS_LANGS.map(l => <option key={l} value={l}>{l}</option>)}
            </select></div>
            <div><select value={transToLang} onChange={e => setTransToLang(e.target.value)} style={{ ...inputStyle, cursor: "pointer" }}>
              {TRANS_LANGS.map(l => <option key={l} value={l}>{l}</option>)}
            </select></div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
            <textarea value={transInput} onChange={e => setTransInput(e.target.value)} placeholder="Text to translate..." rows={5} style={inputStyle} />
            <div style={{ background: "#0a111a", border: "1px solid rgba(108,92,231,0.3)", borderRadius: 7, padding: "10px", minHeight: 140, color: transOutput ? "#c8ddf0" : "#3a5068", whiteSpace: "pre-wrap", wordBreak: "break-word", overflowY: "auto" }}>
              {transLoading ? "⏳ Translating..." : transOutput || "Translation here..."}
            </div>
          </div>
          <button onClick={handleTranslate} disabled={transLoading || !transInput.trim()} style={{ width: "100%", padding: "12px", background: transLoading ? "rgba(108,92,231,0.3)" : "linear-gradient(135deg, #6c5ce7, #a29bfe)", border: "none", borderRadius: 9, color: "#fff", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
            {transLoading ? "⏳ Translating..." : `🌐 Translate to ${transToLang}`}
          </button>
        </div>

        <div style={{ marginTop: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>📸 Data Extractor</h2>
            {extractedData && <button onClick={() => setExtractedData("")} style={{ background: "none", border: "none", color: "#556677", fontSize: 11, cursor: "pointer" }}>✕ Clear</button>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div style={cardStyle}>
              <label style={labelStyle}>📤 Upload File</label>
              <input id="extractInput" type="file" accept=".png,.jpg,.jpeg,.pdf" onChange={async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                setExtracting(true); setExtractedData("");
                try {
                  const ext = file.name.split(".").pop().toLowerCase();
                  const reader = new FileReader();
                  reader.onload = async (ev) => {
                    try {
                      let base64Data = ev.target.result.split(",")[1];
                      let mediaType = ext === "pdf" ? "application/pdf" : ext === "png" ? "image/png" : "image/jpeg";
                      const resp = await fetch("https://api.anthropic.com/v1/messages", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          model: "claude-sonnet-4-6",
                          max_tokens: 2000,
                          messages: [{
                            role: "user",
                            content: [
                              { type: ext === "pdf" ? "document" : "image", source: { type: "base64", media_type: mediaType, data: base64Data } },
                              { type: "text", text: "Extract ALL text. Output ONLY extracted text." }
                            ]
                          }]
                        })
                      });
                      const data = await resp.json();
                      setExtractedData(data.content?.[0]?.text?.trim() || "No text found.");
                    } catch (err) { setExtractedData(`Error: ${err.message}`); }
                    setExtracting(false);
                  };
                  reader.readAsDataURL(file);
                } catch (err) { setExtractedData(`Error: ${err.message}`); setExtracting(false); }
              }} style={{ display: "none" }} />
              <button onClick={() => document.getElementById("extractInput").click()} style={{ background: "linear-gradient(135deg, #e74c3c, #c0392b)", color: "#fff", padding: "12px 18px", fontSize: 13, fontWeight: 600, border: "none", borderRadius: 7, cursor: "pointer", width: "100%", textAlign: "center" }}>
                Choose File (PNG, JPG, PDF)
              </button>
              {extracting && <div style={{ marginTop: 8, textAlign: "center", color: "#e74c3c", fontSize: 12 }}>⏳ Extracting...</div>}
            </div>
            <div style={cardStyle}>
              <label style={labelStyle}>📄 Extracted Text</label>
              <div style={{ background: "#0a111a", border: "1px solid rgba(231,76,60,0.2)", borderRadius: 6, padding: "10px", minHeight: 180, color: extractedData ? "#c8ddf0" : "#3a5068", whiteSpace: "pre-wrap", wordBreak: "break-word", overflowY: "auto", fontSize: 12 }}>
                {extractedData || "Text will appear here..."}
              </div>
              {extractedData && <button onClick={() => { navigator.clipboard.writeText(extractedData); alert("✅ Copied!"); }} style={{ marginTop: 8, width: "100%", padding: "6px", background: "rgba(231,76,60,0.15)", border: "1px solid rgba(231,76,60,0.3)", borderRadius: 5, color: "#e74c3c", fontSize: 11, fontWeight: 600, cursor: "pointer" }}>📋 Copy</button>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
