import { useState, useCallback, useEffect, useRef } from "react";

// ---- DATA DEFINITIONS ----
const CHAN_DOAN_OPTIONS = ["Nhồi máu não", "Xuất huyết não", "Khác"];
const TRI_GIAC_OPTIONS = ["Tỉnh", "Lơ mơ", "Hôn mê", "Kích thích"];
const VAN_DONG_OPTIONS = ["Hạn chế vận động", "Liệt nửa người", "Nằm tại giường"];
const BENH_KEM_OPTIONS = ["THA", "ĐTĐ", "Suy dinh dưỡng"];
const VI_TRI_OPTIONS = ["Cùng cụt", "Gót chân", "Mắt cá", "Mấu chuyển", "Khuỷu tay", "Chẩm"];
const NGUYCО_OPTIONS = ["Thấp", "Nhẹ", "Trung bình", "Cao", "Rất cao"];

const CHECKLIST_ITEMS = [
  "Đánh giá nguy cơ loét bằng thang điểm Braden",
  "Kiểm tra da vùng tỳ đè mỗi ca trực",
  "Xoay trở/thay đổi tư thế định kỳ",
  "Kê gối giảm tỳ đè vùng cùng cụt, gót chân, mắt cá",
  "Kê cao gót chân, tránh tỳ trực tiếp xuống mặt giường",
  "Sử dụng đệm chống loét hoặc dụng cụ hỗ trợ",
  "Giữ da sạch, khô, tránh ẩm ướt",
  "Thay ga, quần áo khi ẩm/bẩn",
  "Vệ sinh da sau đại tiểu tiện",
  "Không kéo lê người bệnh khi thay đổi tư thế",
  "Hỗ trợ dinh dưỡng, đủ năng lượng và đạm",
  "Hướng dẫn người nhà phối hợp xoay trở, quan sát da",
  "Ghi chép tình trạng da và chăm sóc vào hồ sơ",
];

const STORAGE_KEY = "prev_app_data_v1";
const SETTINGS_KEY = "prev_app_settings_v1";

const createEmptyPatient = (id) => ({
  id,
  // Section 1
  maSo: "", tuoi: "", gioi: "", chanDoan: "", chanDoanKhac: "",
  ngayVaoVien: "", soNgayNamVien: "",
  tinhTrangTriGiac: "", tinhTrangVanDong: "",
  daiTieuTienTuChu: "", benhKem: [], benhKemKhac: "",
  // Section 2
  bradenBanDau: "", mucNguyCoBanDau: "",
  daBinhThuong: "", coDoDaBD: "", coPhongRopBD: "", daCoLoet: "",
  viTriLoet: [], viTriLoetKhac: "",
  dungDem: "", coNguoiNha: "",
  // Section 3
  checklist: Object.fromEntries(CHECKLIST_ITEMS.map(k => [k, { co: false, khong: false, ghiChu: "" }])),
  // Section 4
  thoiDiemDanhGia: "",
  bradenSau: "", mucNguyCoSau: "",
  daCaiThien: "", xuatHienLoetMoi: "", doDaGiam: "",
  coPhongRopMoi: "", xoayTroDungKH: "", nguoiNhaHieu: "", hoSoGhiDayDu: "",
  // Section 5
  bangKiemDayDu: "", khongLoetMoi: "", daCaiThienChung: "",
  nguyCoGiam: "", nguoiNhaTotChung: "",
  nhanXetKhac: "", nguoiThuThap: "", ngayThuThap: "",
});

const defaultSettings = { scriptUrl: "", totalPatients: 70 };

const SECTIONS = [
  "1. Thông tin chung",
  "2. Đánh giá ban đầu",
  "3. Bảng kiểm CS",
  "4. Đánh giá sau",
  "5. Kết quả chung",
];

// ---- CSV HELPERS ----
const buildHeaders = () => [
  "STT", "Mã số BN", "Tuổi", "Giới", "Chẩn đoán", "Ngày vào viện", "Số ngày nằm viện",
  "Tình trạng tri giác", "Tình trạng vận động", "Đại tiểu tiện tự chủ", "Bệnh kèm",
  "Braden ban đầu", "Mức nguy cơ ban đầu",
  "Da tỳ đè bình thường", "Có đỏ da", "Có phồng rộp/trợt", "Đã có loét",
  "Vị trí loét/nguy cơ", "Dùng đệm chống loét", "Người nhà phối hợp",
  ...CHECKLIST_ITEMS.flatMap(k => [`${k} (Có)`, `${k} (Không)`, `${k} (Ghi chú)`]),
  "Thời điểm đánh giá sau",
  "Braden sau CS", "Mức nguy cơ sau CS",
  "Da tỳ đè cải thiện", "Xuất hiện loét mới", "Đỏ da giảm",
  "Phồng rộp/trợt mới", "Xoay trở đúng KH", "Người nhà hiểu phòng loét", "Hồ sơ ghi đầy đủ",
  "Bảng kiểm đầy đủ", "Không loét mới", "Da cải thiện",
  "Nguy cơ giảm", "Người nhà phối hợp tốt",
  "Nhận xét khác", "Người thu thập", "Ngày thu thập",
];

const patientToRow = (p) => [
  p.id, p.maSo, p.tuoi, p.gioi,
  p.chanDoan === "Khác" ? p.chanDoanKhac : p.chanDoan,
  p.ngayVaoVien, p.soNgayNamVien,
  p.tinhTrangTriGiac, p.tinhTrangVanDong, p.daiTieuTienTuChu,
  [...p.benhKem, p.benhKemKhac].filter(Boolean).join("; "),
  p.bradenBanDau, p.mucNguyCoBanDau,
  p.daBinhThuong, p.coDoDaBD, p.coPhongRopBD, p.daCoLoet,
  [...p.viTriLoet, p.viTriLoetKhac].filter(Boolean).join("; "),
  p.dungDem, p.coNguoiNha,
  ...CHECKLIST_ITEMS.flatMap(k => [
    p.checklist[k]?.co ? "X" : "",
    p.checklist[k]?.khong ? "X" : "",
    p.checklist[k]?.ghiChu || "",
  ]),
  p.thoiDiemDanhGia,
  p.bradenSau, p.mucNguyCoSau,
  p.daCaiThien, p.xuatHienLoetMoi, p.doDaGiam,
  p.coPhongRopMoi, p.xoayTroDungKH, p.nguoiNhaHieu, p.hoSoGhiDayDu,
  p.bangKiemDayDu, p.khongLoetMoi, p.daCaiThienChung,
  p.nguyCoGiam, p.nguoiNhaTotChung,
  p.nhanXetKhac, p.nguoiThuThap, p.ngayThuThap,
];

const csvRowToPatient = (cols, base) => {
  const p = { ...base };
  p.maSo = cols[1] || "";
  p.tuoi = cols[2] || "";
  p.gioi = cols[3] || "";
  p.chanDoan = cols[4] || "";
  p.ngayVaoVien = cols[5] || "";
  p.soNgayNamVien = cols[6] || "";
  p.tinhTrangTriGiac = cols[7] || "";
  p.tinhTrangVanDong = cols[8] || "";
  p.daiTieuTienTuChu = cols[9] || "";
  p.benhKemKhac = cols[10] || "";
  p.bradenBanDau = cols[11] || "";
  p.mucNguyCoBanDau = cols[12] || "";
  p.daBinhThuong = cols[13] || "";
  p.coDoDaBD = cols[14] || "";
  p.coPhongRopBD = cols[15] || "";
  p.daCoLoet = cols[16] || "";
  p.viTriLoetKhac = cols[17] || "";
  p.dungDem = cols[18] || "";
  p.coNguoiNha = cols[19] || "";
  const clBase = 20;
  const cl = { ...p.checklist };
  CHECKLIST_ITEMS.forEach((k, i) => {
    const b = clBase + i * 3;
    cl[k] = { co: cols[b] === "X", khong: cols[b + 1] === "X", ghiChu: cols[b + 2] || "" };
  });
  p.checklist = cl;
  const afterCL = clBase + CHECKLIST_ITEMS.length * 3; // 59
  p.thoiDiemDanhGia = cols[afterCL] || "";
  p.bradenSau = cols[afterCL + 1] || "";
  p.mucNguyCoSau = cols[afterCL + 2] || "";
  p.daCaiThien = cols[afterCL + 3] || "";
  p.xuatHienLoetMoi = cols[afterCL + 4] || "";
  p.doDaGiam = cols[afterCL + 5] || "";
  p.coPhongRopMoi = cols[afterCL + 6] || "";
  p.xoayTroDungKH = cols[afterCL + 7] || "";
  p.nguoiNhaHieu = cols[afterCL + 8] || "";
  p.hoSoGhiDayDu = cols[afterCL + 9] || "";
  p.bangKiemDayDu = cols[afterCL + 10] || "";
  p.khongLoetMoi = cols[afterCL + 11] || "";
  p.daCaiThienChung = cols[afterCL + 12] || "";
  p.nguyCoGiam = cols[afterCL + 13] || "";
  p.nguoiNhaTotChung = cols[afterCL + 14] || "";
  p.nhanXetKhac = cols[afterCL + 15] || "";
  p.nguoiThuThap = cols[afterCL + 16] || "";
  p.ngayThuThap = cols[afterCL + 17] || "";
  return p;
};

// ---- UI COMPONENTS ----
const RadioGroup = ({ options, value, onChange }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
    {options.map((opt) => (
      <label key={opt} style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 10px", borderRadius: 6, border: `1.5px solid ${value === opt ? "#3b82f6" : "#e2e8f0"}`, background: value === opt ? "#eff6ff" : "white", cursor: "pointer", fontSize: 13, fontWeight: value === opt ? 600 : 400, color: value === opt ? "#1d4ed8" : "#374151", transition: "all 0.15s" }}>
        <input type="radio" style={{ display: "none" }} checked={value === opt} onChange={() => onChange(opt)} />
        {value === opt ? "●" : "○"} {opt}
      </label>
    ))}
  </div>
);

const CheckGroup = ({ options, values, onChange, otherKey, otherValue, onOtherChange }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
    {options.map((opt) => (
      <label key={opt} style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 10px", borderRadius: 6, border: `1.5px solid ${values.includes(opt) ? "#3b82f6" : "#e2e8f0"}`, background: values.includes(opt) ? "#eff6ff" : "white", cursor: "pointer", fontSize: 13, fontWeight: values.includes(opt) ? 600 : 400, color: values.includes(opt) ? "#1d4ed8" : "#374151" }}>
        <input type="checkbox" style={{ display: "none" }} checked={values.includes(opt)} onChange={(e) => { const next = e.target.checked ? [...values, opt] : values.filter((v) => v !== opt); onChange(next); }} />
        {values.includes(opt) ? "☑" : "☐"} {opt}
      </label>
    ))}
    {otherKey !== undefined && (
      <input style={{ padding: "5px 10px", border: "1.5px solid #e2e8f0", borderRadius: 6, fontSize: 13, minWidth: 140, fontFamily: "inherit", outline: "none" }}
        placeholder="Khác: ..." value={otherValue} onChange={(e) => onOtherChange(e.target.value)} />
    )}
  </div>
);

const Field = ({ label, children, required }) => (
  <div style={{ marginBottom: 14 }}>
    <label style={{ display: "block", fontSize: 12, fontWeight: 600, color: "#64748b", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.03em" }}>
      {label}{required && <span style={{ color: "#ef4444" }}> *</span>}
    </label>
    {children}
  </div>
);

const TextInput = ({ value, onChange, placeholder, type }) => (
  <input type={type || "text"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
    style={{ width: "100%", padding: "8px 12px", border: "1.5px solid #e2e8f0", borderRadius: 8, fontSize: 14, outline: "none", fontFamily: "inherit", transition: "border 0.15s" }}
    onFocus={(e) => (e.target.style.borderColor = "#3b82f6")} onBlur={(e) => (e.target.style.borderColor = "#e2e8f0")} />
);

const BradenBadge = ({ score }) => {
  const n = parseInt(score);
  if (!n || n < 1) return null;
  let color = "#16a34a", bg = "#f0fdf4", label = "Thấp";
  if (n <= 9) { color = "#7c3aed"; bg = "#f5f3ff"; label = "Rất cao"; }
  else if (n <= 12) { color = "#dc2626"; bg = "#fef2f2"; label = "Cao"; }
  else if (n <= 14) { color = "#ea580c"; bg = "#fff7ed"; label = "TB"; }
  else if (n <= 18) { color = "#ca8a04"; bg = "#fefce8"; label = "Nhẹ"; }
  return (
    <span style={{ marginLeft: 8, padding: "2px 10px", borderRadius: 20, background: bg, color, fontWeight: 700, fontSize: 12, border: `1px solid ${color}33` }}>
      {n}/23 — {label}
    </span>
  );
};

// ---- SETTINGS MODAL ----
const SettingsModal = ({ settings, onSave, onClose }) => {
  const [local, setLocal] = useState(settings);
  const appsScriptCode = `function doPost(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var data = JSON.parse(e.postData.contents);
    if (sheet.getLastRow() === 0) { sheet.appendRow(data.headers); }
    var lastRow = sheet.getLastRow();
    var maSoRowMap = {};
    if (lastRow > 1) {
      var col2 = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
      col2.forEach(function(r, i) {
        var key = String(r[0]).trim().toLowerCase();
        if (key) maSoRowMap[key] = i + 2;
      });
    }
    var inserted = 0, updated = 0;
    data.rows.forEach(function(row) {
      var maSo = String(row[1] || "").trim().toLowerCase();
      if (!maSo) return;
      if (maSoRowMap[maSo]) {
        sheet.getRange(maSoRowMap[maSo], 1, 1, row.length).setValues([row]);
        updated++;
      } else {
        sheet.appendRow(row);
        maSoRowMap[maSo] = sheet.getLastRow();
        inserted++;
      }
    });
    return ContentService.createTextOutput(JSON.stringify({ success: true, inserted: inserted, updated: updated })).setMimeType(ContentService.MimeType.JSON);
  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({ error: err.message })).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  try {
    var action = e && e.parameter && e.parameter.action;
    if (action === "getMaSoList") {
      var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
      var lastRow = sheet.getLastRow();
      var maSoList = [];
      if (lastRow > 1) {
        var col2 = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
        maSoList = col2.map(function(r) { return String(r[0]).trim(); }).filter(Boolean);
      }
      return ContentService.createTextOutput(JSON.stringify({ maSoList: maSoList })).setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput("Prevention App endpoint OK");
  } catch(err) {
    return ContentService.createTextOutput(JSON.stringify({ error: err.message })).setMimeType(ContentService.MimeType.JSON);
  }
}`;

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "white", borderRadius: 14, padding: 28, width: 520, maxWidth: "95vw", boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, color: "#1e293b", marginBottom: 20 }}>⚙️ Cài đặt</h3>
        <div style={{ marginBottom: 18 }}>
          <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#64748b", marginBottom: 6, textTransform: "uppercase" }}>Số lượng bệnh nhân</label>
          <input type="number" min={1} max={500} value={local.totalPatients}
            onChange={(e) => setLocal({ ...local, totalPatients: Math.max(1, parseInt(e.target.value) || 70) })}
            style={{ padding: "8px 12px", border: "1.5px solid #e2e8f0", borderRadius: 8, fontSize: 14, fontFamily: "inherit", outline: "none", width: 120 }} />
        </div>
        <div style={{ marginBottom: 18 }}>
          <label style={{ display: "block", fontSize: 12, fontWeight: 700, color: "#64748b", marginBottom: 6, textTransform: "uppercase" }}>Google Sheets — Apps Script URL</label>
          <input value={local.scriptUrl} onChange={(e) => setLocal({ ...local, scriptUrl: e.target.value })}
            placeholder="https://script.google.com/macros/s/..."
            style={{ width: "100%", padding: "8px 12px", border: "1.5px solid #e2e8f0", borderRadius: 8, fontSize: 13, fontFamily: "inherit", outline: "none" }} />
          <div style={{ marginTop: 8, padding: "10px 14px", background: "#f0f9ff", borderRadius: 8, fontSize: 12, color: "#0369a1", lineHeight: 1.6 }}>
            <strong>Cách tạo:</strong><br />
            1. Mở <strong>Google Sheets</strong> mới → <strong>Extensions → Apps Script</strong><br />
            2. Dán code từ nút "📋 Copy Apps Script" bên dưới<br />
            3. <strong>Deploy → New deployment → Web app</strong><br />
            4. Chọn "Anyone" → Deploy → Copy URL dán vào đây
          </div>
          <button onClick={() => { navigator.clipboard.writeText(appsScriptCode); alert("✅ Đã copy Apps Script code!"); }}
            style={{ marginTop: 8, padding: "7px 14px", background: "#0ea5e9", color: "white", border: "none", borderRadius: 7, fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
            📋 Copy Apps Script Code
          </button>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 24 }}>
          <button onClick={onClose} style={{ padding: "9px 18px", background: "#f1f5f9", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>Hủy</button>
          <button onClick={() => onSave(local)} style={{ padding: "9px 18px", background: "#3b82f6", color: "white", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>💾 Lưu cài đặt</button>
        </div>
      </div>
    </div>
  );
};

// ---- MAIN APP ----
export default function App() {
  const [settings, setSettings] = useState(() => {
    try { return { ...defaultSettings, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch { return defaultSettings; }
  });

  const [patients, setPatients] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && Array.isArray(saved)) {
        return saved.map((p) => ({ ...createEmptyPatient(p.id), ...p }));
      }
    } catch {}
    return Array.from({ length: settings.totalPatients }, (_, i) => createEmptyPatient(i + 1));
  });

  const [selected, setSelected] = useState(1);
  const [section, setSection] = useState(0);
  const [search, setSearch] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState(null);
  const [sheetStatus, setSheetStatus] = useState(null);
  const [sheetMaSoList, setSheetMaSoList] = useState([]);
  const [sentMaSoSet, setSentMaSoSet] = useState(new Set());
  const [syncStatus, setSyncStatus] = useState(null);
  const importRef = useRef();
  const toastTimerRef = useRef(null);

  const syncFromSheet = async () => {
    if (!settings.scriptUrl) { showToast("⚠️ Chưa cài URL Apps Script.", "warn"); return; }
    setSyncStatus("syncing");
    try {
      const res = await fetch(settings.scriptUrl + "?action=getMaSoList");
      const json = await res.json();
      if (json.maSoList) {
        const list = json.maSoList.map(s => String(s).trim().toLowerCase()).filter(Boolean);
        setSheetMaSoList(list);
        setSyncStatus("ok");
        showToast(`✅ Đã đồng bộ: ${list.length} mã BN từ Sheet.`);
      } else throw new Error(json.error || "Không lấy được dữ liệu");
    } catch (err) {
      setSyncStatus("error");
      showToast("❌ Đồng bộ thất bại: " + err.message, "error");
    }
    setTimeout(() => setSyncStatus(null), 4000);
  };

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(patients)); } catch {}
  }, [patients]);

  useEffect(() => {
    setPatients((prev) => {
      const n = settings.totalPatients;
      if (prev.length === n) return prev;
      if (prev.length < n) return [...prev, ...Array.from({ length: n - prev.length }, (_, i) => createEmptyPatient(prev.length + i + 1))];
      return prev.slice(0, n);
    });
    if (selected > settings.totalPatients) setSelected(settings.totalPatients);
  }, [settings.totalPatients]); // eslint-disable-line

  const showToast = (msg, type = "success") => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ msg, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  };

  const patient = patients.find((p) => p.id === selected) || patients[0];

  const duplicateMap = patients.reduce((acc, p) => {
    if (!p.maSo.trim()) return acc;
    acc[p.maSo.trim().toLowerCase()] = (acc[p.maSo.trim().toLowerCase()] || []).concat(p.id);
    return acc;
  }, {});
  const isDuplicate = (p) => p.maSo.trim() && duplicateMap[p.maSo.trim().toLowerCase()]?.length > 1;
  const currentPatientDuplicate = patient && isDuplicate(patient);
  const duplicateIds = currentPatientDuplicate ? duplicateMap[patient.maSo.trim().toLowerCase()].filter(id => id !== patient.id) : [];
  const isOnSheet = patient && patient.maSo.trim() &&
    sheetMaSoList.includes(patient.maSo.trim().toLowerCase()) &&
    !sentMaSoSet.has(patient.maSo.trim().toLowerCase());

  const update = useCallback((field, value) => {
    setPatients((prev) => prev.map((p) => (p.id === selected ? { ...p, [field]: value } : p)));
  }, [selected]);

  const updateChecklist = useCallback((key, subKey, value) => {
    setPatients((prev) => prev.map((p) => p.id === selected
      ? { ...p, checklist: { ...p.checklist, [key]: { ...p.checklist[key], [subKey]: value } } }
      : p));
  }, [selected]);

  const resetPatient = () => {
    if (!window.confirm(`Xóa toàn bộ dữ liệu bệnh nhân #${selected}?`)) return;
    setPatients((prev) => prev.map((p) => p.id === selected ? createEmptyPatient(selected) : p));
    showToast(`Đã reset BN #${selected}`);
  };

  const exportCSV = () => {
    const headers = buildHeaders();
    const rows = patients.map(patientToRow);
    const csv = [headers.map(h => `"${h}"`).join(","), ...rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `phong_loet_ty_de_${new Date().toLocaleDateString("vi-VN").replace(/\//g, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("✅ Đã xuất CSV thành công!");
  };

  const exportToSheets = async () => {
    if (!settings.scriptUrl) { showToast("⚠️ Chưa cài URL Apps Script.", "warn"); return; }
    const toSend = patients.filter(p => p.maSo.trim());
    if (toSend.length === 0) { showToast("⚠️ Chưa có bệnh nhân nào có Mã số.", "warn"); return; }
    setSheetStatus("sending");
    try {
      const res = await fetch(settings.scriptUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ headers: buildHeaders(), rows: toSend.map(patientToRow).map(r => r.map(v => String(v ?? ""))) }),
      });
      const json = await res.json();
      if (json.success) {
        setSheetStatus("ok");
        setSentMaSoSet(prev => { const next = new Set(prev); toSend.forEach(p => next.add(p.maSo.trim().toLowerCase())); return next; });
        showToast(`✅ Gửi xong: ${json.inserted || 0} thêm mới, ${json.updated || 0} cập nhật.`);
      } else throw new Error(json.error || "Unknown error");
    } catch (err) {
      setSheetStatus("error");
      showToast("❌ Gửi thất bại: " + err.message, "error");
    }
    setTimeout(() => setSheetStatus(null), 4000);
  };

  const handleImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target.result.replace(/^﻿/, "");
        const lines = text.split(/\r?\n/).filter(Boolean);
        const parseCSVRow = (line) => {
          const result = []; let inQ = false, cur = "";
          for (let i = 0; i < line.length; i++) {
            const c = line[i];
            if (c === '"' && !inQ) inQ = true;
            else if (c === '"' && inQ && line[i + 1] === '"') { cur += '"'; i++; }
            else if (c === '"' && inQ) inQ = false;
            else if (c === ',' && !inQ) { result.push(cur); cur = ""; }
            else cur += c;
          }
          result.push(cur);
          return result;
        };
        const updated = [...patients];
        let count = 0;
        lines.slice(1).forEach((line) => {
          const cols = parseCSVRow(line);
          const id = parseInt(cols[0]);
          if (!id || id < 1) return;
          const idx = updated.findIndex(p => p.id === id);
          if (idx === -1) return;
          updated[idx] = csvRowToPatient(cols, updated[idx]);
          count++;
        });
        setPatients(updated);
        showToast(`✅ Đã import ${count} bệnh nhân từ CSV!`);
      } catch (err) { showToast("❌ Lỗi import: " + err.message, "error"); }
    };
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  };

  const saveSettings = (newSettings) => {
    setSettings(newSettings);
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(newSettings)); } catch {}
    setShowSettings(false);
    showToast("✅ Đã lưu cài đặt!");
  };

  const filled = patients.filter(p => p.maSo.trim() || p.tuoi.trim()).length;
  const filtered = patients.filter(p => String(p.id).includes(search) || p.maSo.toLowerCase().includes(search.toLowerCase()));

  const sectionCompletion = patient ? [
    !!(patient.tuoi && patient.gioi && patient.chanDoan),
    !!(patient.bradenBanDau && patient.mucNguyCoBanDau),
    CHECKLIST_ITEMS.some(k => patient.checklist[k]?.co || patient.checklist[k]?.khong),
    !!(patient.thoiDiemDanhGia && patient.bradenSau),
    !!(patient.nguoiThuThap && patient.ngayThuThap),
  ] : Array(5).fill(false);

  if (!patient) return null;

  return (
    <div style={{ display: "flex", height: "100vh", fontFamily: "'Be Vietnam Pro', sans-serif", background: "#f0f4f8", overflow: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 5px; }
        ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 3px; }
        .pat-item { cursor: pointer; padding: 8px 10px; border-radius: 8px; margin-bottom: 3px; display: flex; align-items: center; gap: 8px; transition: all 0.15s; }
        .pat-item:hover { background: #e2e8f0; }
        .pat-item.active { background: #1e40af; color: white; }
        .sec-btn { padding: 7px 10px; border-radius: 8px; cursor: pointer; font-size: 12px; font-weight: 600; transition: all 0.15s; border: none; display: flex; align-items: center; gap: 5px; text-align: left; width: 100%; background: transparent; color: #475569; }
        .sec-btn:hover { background: #e2e8f0; }
        .sec-btn.active { background: #dbeafe; color: #1d4ed8; }
        .card { background: white; border-radius: 12px; padding: 20px; margin-bottom: 14px; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
        .section-title { font-size: 15px; font-weight: 700; color: #1e293b; margin-bottom: 16px; padding-bottom: 8px; border-bottom: 2px solid #3b82f6; }
        .check-table-row { display: grid; grid-template-columns: 1fr 50px 60px 1fr; gap: 8px; align-items: center; padding: 7px 8px; border-radius: 6px; }
        .check-table-row:hover { background: #f8fafc; }
        .col-h { font-size: 11px; font-weight: 700; color: #64748b; text-align: center; text-transform: uppercase; }
        .checkbox { width: 16px; height: 16px; cursor: pointer; accent-color: #3b82f6; }
        .btn { padding: 9px 16px; border-radius: 8px; font-weight: 600; font-size: 13px; cursor: pointer; border: none; transition: all 0.15s; font-family: inherit; }
        .btn-nav { background: #f1f5f9; color: #374151; }
        .btn-nav:hover { background: #e2e8f0; }
        .btn-export { background: #16a34a; color: white; }
        .btn-export:hover { background: #15803d; }
        .btn-sheets { background: #0ea5e9; color: white; }
        .btn-sheets:hover { background: #0284c7; }
        .btn-reset { background: #fee2e2; color: #dc2626; }
        .btn-reset:hover { background: #fecaca; }
        .toast { position: fixed; bottom: 24px; right: 24px; padding: 12px 20px; border-radius: 10px; font-size: 14px; font-weight: 600; z-index: 200; box-shadow: 0 4px 16px rgba(0,0,0,0.15); animation: fadeIn 0.2s ease; }
        @keyframes fadeIn { from { opacity:0; transform: translateY(8px); } to { opacity:1; transform: translateY(0); } }
        .autosave-dot { width:8px; height:8px; border-radius:50%; background:#22c55e; display:inline-block; margin-right:4px; }
      `}</style>

      {toast && (
        <div className="toast" style={{ background: toast.type === "error" ? "#fee2e2" : toast.type === "warn" ? "#fef9c3" : "#f0fdf4", color: toast.type === "error" ? "#dc2626" : toast.type === "warn" ? "#92400e" : "#15803d", border: `1px solid ${toast.type === "error" ? "#fca5a5" : toast.type === "warn" ? "#fde68a" : "#86efac"}` }}>
          {toast.msg}
        </div>
      )}
      {showSettings && <SettingsModal settings={settings} onSave={saveSettings} onClose={() => setShowSettings(false)} />}
      <input ref={importRef} type="file" accept=".csv" style={{ display: "none" }} onChange={handleImport} />

      {/* LEFT: Patient list */}
      <div style={{ width: 200, background: "white", borderRight: "1px solid #e2e8f0", display: "flex", flexDirection: "column", flexShrink: 0 }}>
        <div style={{ padding: "14px 10px", borderBottom: "1px solid #e2e8f0" }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#1e293b", marginBottom: 4 }}>🏥 Danh sách BN</div>
          <div style={{ fontSize: 11, color: "#64748b", marginBottom: 6, display: "flex", alignItems: "center" }}>
            <span className="autosave-dot"></span>
            Đã nhập: <strong style={{ color: "#16a34a", marginLeft: 3 }}>{filled}</strong>/{settings.totalPatients}
          </div>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="🔍 Tìm..."
            style={{ width: "100%", padding: "6px 8px", border: "1.5px solid #e2e8f0", borderRadius: 7, fontSize: 13, outline: "none", fontFamily: "inherit" }} />
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: 8 }}>
          {filtered.map((p) => {
            const dup = isDuplicate(p);
            const n = parseInt(p.bradenBanDau);
            let dotColor = "#94a3b8";
            if (n && n <= 12) dotColor = "#ef4444";
            else if (n && n <= 18) dotColor = "#f59e0b";
            else if (n && n >= 19) dotColor = "#22c55e";
            return (
              <div key={p.id} className={`pat-item ${p.id === selected ? "active" : ""}`}
                onClick={() => { setSelected(p.id); setSection(0); }}
                style={{ borderLeft: dup ? "3px solid #ef4444" : (p.maSo || p.tuoi) ? "3px solid #22c55e" : "3px solid transparent" }}>
                <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.6 }}>#{p.id}</span>
                <span style={{ fontSize: 12, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {p.maSo || <span style={{ opacity: 0.4 }}>Chưa nhập</span>}
                </span>
                {n > 0 && <span style={{ width: 7, height: 7, borderRadius: "50%", background: dotColor, flexShrink: 0 }} title={`Braden: ${n}`}></span>}
                {dup && <span title="Mã số trùng!" style={{ fontSize: 12 }}>⚠️</span>}
              </div>
            );
          })}
        </div>
        <div style={{ padding: 10, borderTop: "1px solid #e2e8f0", display: "flex", flexDirection: "column", gap: 6 }}>
          <button className="btn btn-export" onClick={exportCSV} style={{ width: "100%" }}>⬇ Xuất CSV</button>
          <button className="btn btn-sheets" onClick={exportToSheets} style={{ width: "100%", opacity: sheetStatus === "sending" ? 0.7 : 1 }} disabled={sheetStatus === "sending"}>
            {sheetStatus === "sending" ? "⏳ Đang gửi..." : sheetStatus === "ok" ? "✅ Sheets" : "📊 Gửi Sheets"}
          </button>
          <button className="btn" onClick={syncFromSheet} disabled={syncStatus === "syncing"}
            style={{ width: "100%", background: syncStatus === "ok" ? "#f0fdf4" : "#f8fafc", color: syncStatus === "ok" ? "#16a34a" : "#374151", fontSize: 12, border: `1px solid ${sheetMaSoList.length > 0 ? "#86efac" : "#e2e8f0"}` }}>
            {syncStatus === "syncing" ? "⏳ Đang đồng bộ..." : syncStatus === "ok" ? `✅ Đã đồng bộ (${sheetMaSoList.length})` : `🔄 Đồng bộ Sheet${sheetMaSoList.length > 0 ? ` (${sheetMaSoList.length})` : ""}`}
          </button>
          <div style={{ display: "flex", gap: 6 }}>
            <button className="btn" style={{ flex: 1, background: "#f8fafc", color: "#374151", fontSize: 12 }} onClick={() => importRef.current.click()}>📥 Import</button>
            <button className="btn" style={{ flex: 1, background: "#f8fafc", color: "#374151", fontSize: 12 }} onClick={() => setShowSettings(true)}>⚙️</button>
          </div>
        </div>
      </div>

      {/* MIDDLE: Section nav */}
      <div style={{ width: 160, background: "#f8fafc", borderRight: "1px solid #e2e8f0", padding: "12px 8px", overflowY: "auto", flexShrink: 0 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8", marginBottom: 10, paddingLeft: 4, textTransform: "uppercase" }}>Phần</div>
        {SECTIONS.map((s, i) => (
          <button key={i} className={`sec-btn ${section === i ? "active" : ""}`} onClick={() => setSection(i)}>
            <span style={{ fontSize: 15 }}>{sectionCompletion[i] ? "✅" : "○"}</span>
            <span>{s}</span>
          </button>
        ))}
      </div>

      {/* RIGHT: Form */}
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px" }}>
        <div style={{ maxWidth: 820, margin: "0 auto" }}>
          {/* Header */}
          <div style={{ marginBottom: 18, display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: "#1e293b" }}>Bệnh nhân #{patient.id}</h2>
              <p style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>Phòng loét tỳ đè — Khoa Đột quỵ não, BV 108</p>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-reset" onClick={resetPatient}>🗑 Reset BN</button>
              <button className="btn btn-nav" onClick={() => setSection(s => Math.max(0, s - 1))} disabled={section === 0}>◀ Trước</button>
              <button className="btn btn-nav" onClick={() => setSection(s => Math.min(4, s + 1))} disabled={section === 4}>Sau ▶</button>
            </div>
          </div>

          {/* SECTION 1 */}
          {section === 0 && (
            <div className="card">
              <div className="section-title">1. Thông tin chung người bệnh</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                <Field label="Mã số người bệnh" required>
                  <TextInput value={patient.maSo} onChange={(v) => update("maSo", v)} placeholder="VD: BN001" />
                  {currentPatientDuplicate && (
                    <div style={{ marginTop: 6, padding: "7px 12px", background: "#fef2f2", border: "1.5px solid #fca5a5", borderRadius: 7, fontSize: 12, color: "#dc2626", fontWeight: 600 }}>
                      ⚠️ Trùng với BN #{duplicateIds.join(", #")} trên máy này!
                    </div>
                  )}
                  {isOnSheet && !currentPatientDuplicate && (
                    <div style={{ marginTop: 6, padding: "7px 12px", background: "#fff7ed", border: "1.5px solid #fed7aa", borderRadius: 7, fontSize: 12, color: "#c2410c", fontWeight: 600 }}>
                      ⚠️ Mã này đã tồn tại trên Google Sheet!
                    </div>
                  )}
                </Field>
                <Field label="Tuổi" required><TextInput value={patient.tuoi} onChange={(v) => update("tuoi", v)} placeholder="VD: 68" /></Field>
                <Field label="Giới" required><RadioGroup options={["Nam", "Nữ"]} value={patient.gioi} onChange={(v) => update("gioi", v)} /></Field>
                <Field label="Ngày vào viện"><TextInput value={patient.ngayVaoVien} onChange={(v) => update("ngayVaoVien", v)} placeholder="DD/MM/YYYY" /></Field>
                <Field label="Chẩn đoán" required>
                  <RadioGroup options={CHAN_DOAN_OPTIONS} value={patient.chanDoan} onChange={(v) => update("chanDoan", v)} />
                  {patient.chanDoan === "Khác" && (
                    <div style={{ marginTop: 6 }}>
                      <TextInput value={patient.chanDoanKhac} onChange={(v) => update("chanDoanKhac", v)} placeholder="Nhập chẩn đoán khác..." />
                    </div>
                  )}
                </Field>
                <Field label="Số ngày nằm viện đến khi KS">
                  <TextInput value={patient.soNgayNamVien} onChange={(v) => update("soNgayNamVien", v)} placeholder="VD: 5 ngày" />
                </Field>
                <Field label="Tình trạng tri giác">
                  <RadioGroup options={TRI_GIAC_OPTIONS} value={patient.tinhTrangTriGiac} onChange={(v) => update("tinhTrangTriGiac", v)} />
                </Field>
                <Field label="Tình trạng vận động">
                  <RadioGroup options={VAN_DONG_OPTIONS} value={patient.tinhTrangVanDong} onChange={(v) => update("tinhTrangVanDong", v)} />
                </Field>
                <Field label="Đại tiểu tiện tự chủ">
                  <RadioGroup options={["Có", "Không"]} value={patient.daiTieuTienTuChu} onChange={(v) => update("daiTieuTienTuChu", v)} />
                </Field>
                <Field label="Bệnh kèm theo">
                  <CheckGroup options={BENH_KEM_OPTIONS} values={patient.benhKem} onChange={(v) => update("benhKem", v)}
                    otherKey="benhKemKhac" otherValue={patient.benhKemKhac} onOtherChange={(v) => update("benhKemKhac", v)} />
                </Field>
              </div>
            </div>
          )}

          {/* SECTION 2 */}
          {section === 1 && (
            <div className="card">
              <div className="section-title">2. Đánh giá ban đầu trước áp dụng bảng kiểm</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                <Field label="Tổng điểm Braden ban đầu" required>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <input type="number" min={6} max={23} value={patient.bradenBanDau}
                      onChange={e => update("bradenBanDau", e.target.value)} placeholder="6–23"
                      style={{ width: 90, padding: "8px 12px", border: "1.5px solid #e2e8f0", borderRadius: 8, fontSize: 14, fontFamily: "inherit", outline: "none" }}
                      onFocus={e => e.target.style.borderColor = "#3b82f6"} onBlur={e => e.target.style.borderColor = "#e2e8f0"} />
                    <BradenBadge score={patient.bradenBanDau} />
                  </div>
                </Field>
                <Field label="Mức nguy cơ loét tỳ đè" required>
                  <RadioGroup options={NGUYCО_OPTIONS} value={patient.mucNguyCoBanDau} onChange={(v) => update("mucNguyCoBanDau", v)} />
                </Field>
                <Field label="Da vùng tỳ đè bình thường">
                  <RadioGroup options={["Có", "Không"]} value={patient.daBinhThuong} onChange={(v) => update("daBinhThuong", v)} />
                </Field>
                <Field label="Có đỏ da vùng tỳ đè">
                  <RadioGroup options={["Có", "Không"]} value={patient.coDoDaBD} onChange={(v) => update("coDoDaBD", v)} />
                </Field>
                <Field label="Có phồng rộp/trợt da">
                  <RadioGroup options={["Có", "Không"]} value={patient.coPhongRopBD} onChange={(v) => update("coPhongRopBD", v)} />
                </Field>
                <Field label="Đã có loét tỳ đè">
                  <RadioGroup options={["Có", "Không"]} value={patient.daCoLoet} onChange={(v) => update("daCoLoet", v)} />
                </Field>
                <div style={{ gridColumn: "span 2" }}>
                  <Field label="Vị trí nguy cơ/loét">
                    <CheckGroup options={VI_TRI_OPTIONS} values={patient.viTriLoet} onChange={(v) => update("viTriLoet", v)}
                      otherKey="viTriLoetKhac" otherValue={patient.viTriLoetKhac} onOtherChange={(v) => update("viTriLoetKhac", v)} />
                  </Field>
                </div>
                <Field label="Có dùng đệm chống loét">
                  <RadioGroup options={["Có", "Không"]} value={patient.dungDem} onChange={(v) => update("dungDem", v)} />
                </Field>
                <Field label="Người nhà phối hợp chăm sóc">
                  <RadioGroup options={["Có", "Không"]} value={patient.coNguoiNha} onChange={(v) => update("coNguoiNha", v)} />
                </Field>
              </div>
            </div>
          )}

          {/* SECTION 3 */}
          {section === 2 && (
            <div className="card">
              <div className="section-title">3. Bảng kiểm chăm sóc phòng loét tỳ đè</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 50px 60px 1fr", gap: 8, marginBottom: 8, padding: "0 8px" }}>
                <div className="col-h" style={{ textAlign: "left" }}>Nội dung chăm sóc</div>
                <div className="col-h">Có</div>
                <div className="col-h">Không</div>
                <div className="col-h">Ghi chú</div>
              </div>
              {CHECKLIST_ITEMS.map((item) => (
                <div className="check-table-row" key={item}>
                  <span style={{ fontSize: 13, color: "#374151", lineHeight: 1.4 }}>{item}</span>
                  <div style={{ textAlign: "center" }}>
                    <input type="checkbox" className="checkbox" checked={patient.checklist[item]?.co || false}
                      onChange={(e) => updateChecklist(item, "co", e.target.checked)} />
                  </div>
                  <div style={{ textAlign: "center" }}>
                    <input type="checkbox" className="checkbox" checked={patient.checklist[item]?.khong || false}
                      onChange={(e) => updateChecklist(item, "khong", e.target.checked)} />
                  </div>
                  <input value={patient.checklist[item]?.ghiChu || ""} onChange={(e) => updateChecklist(item, "ghiChu", e.target.value)}
                    placeholder={item.includes("Xoay trở") ? "Số lần/ngày: ..." : "Ghi chú..."}
                    style={{ padding: "5px 8px", border: "1.5px solid #e2e8f0", borderRadius: 6, fontSize: 12, fontFamily: "inherit", width: "100%", outline: "none" }} />
                </div>
              ))}
              <div style={{ marginTop: 14, padding: "10px 14px", background: "#f0fdf4", borderRadius: 8, fontSize: 13, color: "#15803d", fontWeight: 600 }}>
                ✅ Đã thực hiện: {CHECKLIST_ITEMS.filter(k => patient.checklist[k]?.co).length}/{CHECKLIST_ITEMS.length} mục
              </div>
            </div>
          )}

          {/* SECTION 4 */}
          {section === 3 && (
            <div className="card">
              <div className="section-title">4. Đánh giá sau áp dụng bảng kiểm</div>
              <Field label="Thời điểm đánh giá" required>
                <RadioGroup options={["Sau 3 ngày", "Sau 5 ngày", "Sau 7 ngày", "Khi ra viện"]} value={patient.thoiDiemDanhGia} onChange={(v) => update("thoiDiemDanhGia", v)} />
              </Field>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginTop: 10 }}>
                <Field label="Tổng điểm Braden sau chăm sóc" required>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <input type="number" min={6} max={23} value={patient.bradenSau}
                      onChange={e => update("bradenSau", e.target.value)} placeholder="6–23"
                      style={{ width: 90, padding: "8px 12px", border: "1.5px solid #e2e8f0", borderRadius: 8, fontSize: 14, fontFamily: "inherit", outline: "none" }}
                      onFocus={e => e.target.style.borderColor = "#3b82f6"} onBlur={e => e.target.style.borderColor = "#e2e8f0"} />
                    <BradenBadge score={patient.bradenSau} />
                  </div>
                </Field>
                <Field label="Mức nguy cơ sau chăm sóc">
                  <RadioGroup options={NGUYCО_OPTIONS} value={patient.mucNguyCoSau} onChange={(v) => update("mucNguyCoSau", v)} />
                </Field>
                {patient.bradenBanDau && patient.bradenSau && (
                  <div style={{ gridColumn: "span 2", padding: "10px 14px", background: parseInt(patient.bradenSau) > parseInt(patient.bradenBanDau) ? "#f0fdf4" : "#fef2f2", borderRadius: 8, fontSize: 13, fontWeight: 600, color: parseInt(patient.bradenSau) > parseInt(patient.bradenBanDau) ? "#15803d" : "#dc2626" }}>
                    {parseInt(patient.bradenSau) > parseInt(patient.bradenBanDau)
                      ? `📈 Cải thiện: ${patient.bradenBanDau} → ${patient.bradenSau} (+${parseInt(patient.bradenSau) - parseInt(patient.bradenBanDau)} điểm)`
                      : parseInt(patient.bradenSau) < parseInt(patient.bradenBanDau)
                        ? `📉 Xấu hơn: ${patient.bradenBanDau} → ${patient.bradenSau} (${parseInt(patient.bradenSau) - parseInt(patient.bradenBanDau)} điểm)`
                        : `➡ Không thay đổi: ${patient.bradenBanDau} điểm`}
                  </div>
                )}
                <Field label="Da vùng tỳ đè cải thiện">
                  <RadioGroup options={["Có", "Không"]} value={patient.daCaiThien} onChange={(v) => update("daCaiThien", v)} />
                </Field>
                <Field label="Xuất hiện loét tỳ đè mới">
                  <RadioGroup options={["Có", "Không"]} value={patient.xuatHienLoetMoi} onChange={(v) => update("xuatHienLoetMoi", v)} />
                </Field>
                <Field label="Đỏ da vùng tỳ đè giảm">
                  <RadioGroup options={["Có", "Không", "Không có từ đầu"]} value={patient.doDaGiam} onChange={(v) => update("doDaGiam", v)} />
                </Field>
                <Field label="Có phồng rộp/trợt da mới">
                  <RadioGroup options={["Có", "Không"]} value={patient.coPhongRopMoi} onChange={(v) => update("coPhongRopMoi", v)} />
                </Field>
                <Field label="Xoay trở đúng kế hoạch">
                  <RadioGroup options={["Có", "Không"]} value={patient.xoayTroDungKH} onChange={(v) => update("xoayTroDungKH", v)} />
                </Field>
                <Field label="Người nhà hiểu cách phòng loét">
                  <RadioGroup options={["Có", "Không"]} value={patient.nguoiNhaHieu} onChange={(v) => update("nguoiNhaHieu", v)} />
                </Field>
                <Field label="Hồ sơ chăm sóc ghi đầy đủ">
                  <RadioGroup options={["Có", "Không"]} value={patient.hoSoGhiDayDu} onChange={(v) => update("hoSoGhiDayDu", v)} />
                </Field>
              </div>
            </div>
          )}

          {/* SECTION 5 */}
          {section === 4 && (
            <div className="card">
              <div className="section-title">5. Kết quả chung</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                <Field label="Bảng kiểm được thực hiện đầy đủ">
                  <RadioGroup options={["Có", "Không"]} value={patient.bangKiemDayDu} onChange={(v) => update("bangKiemDayDu", v)} />
                </Field>
                <Field label="Người bệnh không xuất hiện loét mới">
                  <RadioGroup options={["Có", "Không"]} value={patient.khongLoetMoi} onChange={(v) => update("khongLoetMoi", v)} />
                </Field>
                <Field label="Tình trạng da tỳ đè được cải thiện">
                  <RadioGroup options={["Có", "Không"]} value={patient.daCaiThienChung} onChange={(v) => update("daCaiThienChung", v)} />
                </Field>
                <Field label="Nguy cơ loét tỳ đè giảm sau chăm sóc">
                  <RadioGroup options={["Có", "Không"]} value={patient.nguyCoGiam} onChange={(v) => update("nguyCoGiam", v)} />
                </Field>
                <Field label="Người nhà phối hợp chăm sóc tốt">
                  <RadioGroup options={["Có", "Không"]} value={patient.nguoiNhaTotChung} onChange={(v) => update("nguoiNhaTotChung", v)} />
                </Field>
                <Field label="Nhận xét khác">
                  <textarea value={patient.nhanXetKhac} onChange={(e) => update("nhanXetKhac", e.target.value)}
                    placeholder="Ghi chú thêm..."
                    style={{ width: "100%", padding: "8px 12px", border: "1.5px solid #e2e8f0", borderRadius: 8, fontSize: 14, fontFamily: "inherit", outline: "none", minHeight: 70, resize: "vertical" }}
                    onFocus={e => e.target.style.borderColor = "#3b82f6"} onBlur={e => e.target.style.borderColor = "#e2e8f0"} />
                </Field>
                <Field label="Người thu thập số liệu" required>
                  <TextInput value={patient.nguoiThuThap} onChange={(v) => update("nguoiThuThap", v)} placeholder="Họ tên điều dưỡng" />
                </Field>
                <Field label="Ngày thu thập" required>
                  <TextInput value={patient.ngayThuThap} onChange={(v) => update("ngayThuThap", v)} placeholder="DD/MM/YYYY" />
                </Field>
              </div>

              {/* Summary */}
              <div style={{ marginTop: 18, padding: "14px 16px", background: "#f0fdf4", border: "1.5px solid #86efac", borderRadius: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: "#15803d", marginBottom: 10 }}>📋 Tóm tắt BN #{patient.id}</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 13, color: "#374151" }}>
                  <span>Mã BN: <strong>{patient.maSo || "—"}</strong></span>
                  <span>Tuổi/Giới: <strong>{patient.tuoi || "—"}/{patient.gioi || "—"}</strong></span>
                  <span>Braden ban đầu: <strong>{patient.bradenBanDau || "—"}</strong></span>
                  <span>Braden sau: <strong>{patient.bradenSau || "—"}</strong></span>
                  <span>Nguy cơ ban đầu: <strong>{patient.mucNguyCoBanDau || "—"}</strong></span>
                  <span>Nguy cơ sau: <strong>{patient.mucNguyCoSau || "—"}</strong></span>
                  <span>Loét mới: <strong style={{ color: patient.xuatHienLoetMoi === "Có" ? "#dc2626" : "#16a34a" }}>{patient.xuatHienLoetMoi || "—"}</strong></span>
                  <span>Bảng kiểm ĐĐ: <strong>{patient.bangKiemDayDu || "—"}</strong></span>
                </div>
              </div>
            </div>
          )}

          {/* Nav bottom */}
          <div style={{ display: "flex", justifyContent: "space-between", paddingBottom: 24 }}>
            <button className="btn btn-nav" onClick={() => setSection(s => Math.max(0, s - 1))} disabled={section === 0}>◀ Phần trước</button>
            {section < 4
              ? <button className="btn" style={{ background: "#3b82f6", color: "white" }} onClick={() => setSection(s => s + 1)}>Phần tiếp ▶</button>
              : <button className="btn btn-export" onClick={exportCSV}>⬇ Xuất CSV</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
