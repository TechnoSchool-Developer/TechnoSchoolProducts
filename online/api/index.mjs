// server/index.ts
import express from "express";
import cors from "cors";
import multer from "multer";
import fs6 from "fs";
import path7 from "path";
import crypto8 from "crypto";
import { spawn as spawn2 } from "child_process";

// server/excel.ts
import * as XLSX from "xlsx";
function generateOrderTemplateBuffer(catalog) {
  const wb = XLSX.utils.book_new();
  const headers = [
    "Series ID",
    "Series Name",
    "Grade 1 / L1",
    "Grade 2 / L2",
    "Grade 3 / L3",
    "Grade 4 / L4",
    "Grade 5 / L5",
    "Grade 6 / L6",
    "Grade 7",
    "Grade 8",
    "Grade 9",
    "Grade 10"
  ];
  const rows = [headers];
  for (const s of catalog.series) {
    const availableGrades = new Set(s.grades.map((g) => g.grade));
    const row = [s.id, s.name];
    for (let g = 1; g <= 10; g++) {
      row.push(availableGrades.has(g) ? "NO" : "N/A");
    }
    rows.push(row);
  }
  const wsMatrix = XLSX.utils.aoa_to_sheet(rows);
  wsMatrix["!cols"] = [
    { wch: 18 },
    { wch: 22 },
    ...Array.from({ length: 10 }, () => ({ wch: 13 }))
  ];
  XLSX.utils.book_append_sheet(wb, wsMatrix, "Series_Order_Matrix");
  const eliteRows = [["Module ID", "Module Name", "Level", "Include (YES/NO)"]];
  for (const m of catalog.eliteModules) {
    eliteRows.push([m.id, m.name, m.levelLabel, "NO"]);
  }
  const wsElite = XLSX.utils.aoa_to_sheet(eliteRows);
  wsElite["!cols"] = [{ wch: 24 }, { wch: 28 }, { wch: 12 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsElite, "Elite_Modules");
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
}
function isTruthyCell(val) {
  if (val === true || val === 1) return true;
  if (typeof val === "string") {
    const norm = val.trim().toLowerCase();
    return norm === "yes" || norm === "y" || norm === "1" || norm === "true" || norm === "x";
  }
  return false;
}
function parseOrderExcelBuffer(buffer, catalog) {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const selections = [];
  const eliteModuleIds = [];
  const matrixSheetName = wb.SheetNames.find((n) => n.toLowerCase().includes("matrix")) || wb.SheetNames[0];
  if (matrixSheetName) {
    const ws = wb.Sheets[matrixSheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || !row[0]) continue;
      const seriesId = String(row[0]).trim();
      const seriesDef = catalog.series.find((s) => s.id === seriesId);
      if (!seriesDef) continue;
      const availableGrades = new Set(seriesDef.grades.map((g) => g.grade));
      const chosenGrades = [];
      for (let g = 1; g <= 10; g++) {
        const cell = row[g + 1];
        if (availableGrades.has(g) && isTruthyCell(cell)) {
          chosenGrades.push(g);
        }
      }
      if (chosenGrades.length > 0) {
        selections.push({ seriesId, grades: chosenGrades });
      }
    }
  }
  const eliteSheetName = wb.SheetNames.find((n) => n.toLowerCase().includes("elite"));
  if (eliteSheetName) {
    const ws = wb.Sheets[eliteSheetName];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1 });
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || !row[0]) continue;
      const modId = String(row[0]).trim();
      if (catalog.eliteModules.some((m) => m.id === modId) && isTruthyCell(row[3])) {
        eliteModuleIds.push(modId);
      }
    }
  }
  return { selections, eliteModuleIds };
}
function parseGradesSpec(spec, availableGrades) {
  const str = String(spec || "").trim();
  if (!str) return [];
  if (str.toLowerCase() === "all") return Array.from(availableGrades).sort((a, b) => a - b);
  const result = /* @__PURE__ */ new Set();
  for (const part of str.split(",")) {
    const p = part.trim();
    const rangeMatch = /^(\d+)\s*[-–—]\s*(\d+)$/.exec(p);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      for (let g = Math.min(start, end); g <= Math.max(start, end); g++) {
        if (availableGrades.has(g)) result.add(g);
      }
    } else {
      const num = Number(p.replace(/[^0-9]/g, ""));
      if (num && availableGrades.has(num)) result.add(num);
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}
function parseBulkSchoolsExcelBuffer(buffer, catalog) {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheetName = wb.SheetNames.find((n) => n.toLowerCase().includes("school")) || wb.SheetNames[0];
  if (!sheetName) return [];
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName]);
  const results = [];
  for (const row of rows) {
    const schoolName = String(
      row["School Name"] || row["schoolName"] || row["School"] || ""
    ).trim();
    if (!schoolName) continue;
    const city = String(row["City"] || row["city"] || row["City / Branch"] || "").trim();
    const executiveName = String(
      row["Executive Name"] || row["School Executive"] || row["Executive"] || row["Name"] || ""
    ).trim();
    const rawSystem = row["System"] || row["Systems"] || row["System Limit"] || row["Max Systems"] || row["Seats"];
    const parsedSys = Number(String(rawSystem || "").replace(/[^0-9]/g, ""));
    const maxSystems = parsedSys > 0 ? parsedSys : 30;
    const rawPlat = String(row["Platform"] || "win7").trim().toLowerCase();
    const platform = rawPlat === "android" ? "android" : rawPlat === "win10" ? "win10" : "win7";
    const rawDeliv = String(row["Deliverables"] || "ppt,video,exam,template").trim();
    const deliverables = rawDeliv.split(",").map((d) => d.trim().toLowerCase()).filter(Boolean);
    const seriesRaw = String(row["Series & Classes"] || row["Orders"] || "").trim();
    const singleSeriesCol = String(
      row["Series ID"] || row["Series"] || row["Series Name"] || ""
    ).trim();
    const selections = [];
    if (seriesRaw) {
      for (const seg of seriesRaw.split(";")) {
        const [sKey, gSpec] = seg.split(":").map((x) => (x || "").trim());
        if (!sKey || !gSpec) continue;
        const sDef = catalog.series.find(
          (s) => s.id.toLowerCase() === sKey.toLowerCase() || s.name.toLowerCase() === sKey.toLowerCase()
        );
        if (!sDef) continue;
        const avail = new Set(sDef.grades.map((g) => g.grade));
        const grades = parseGradesSpec(gSpec, avail);
        if (grades.length > 0) selections.push({ seriesId: sDef.id, grades });
      }
    } else if (singleSeriesCol) {
      const sDef = catalog.series.find(
        (s) => s.id.toLowerCase() === singleSeriesCol.toLowerCase() || s.name.toLowerCase() === singleSeriesCol.toLowerCase()
      );
      if (sDef) {
        const avail = new Set(sDef.grades.map((g) => g.grade));
        const grades = parseGradesSpec(row["Classes"] || row["Grades"] || row["Class"], avail);
        if (grades.length > 0) selections.push({ seriesId: sDef.id, grades });
      }
    }
    const eliteRaw = String(row["Elite Modules"] || "").trim();
    const eliteModuleIds = eliteRaw ? eliteRaw.split(",").map((e) => e.trim()).filter((id) => catalog.eliteModules.some((m) => m.id === id)) : [];
    if (selections.length > 0 || eliteModuleIds.length > 0) {
      results.push({
        schoolName,
        city,
        executiveName: executiveName || void 0,
        maxSystems,
        platform,
        deliverables: deliverables.length > 0 ? deliverables : ["ppt", "video", "exam", "template"],
        selections,
        eliteModuleIds
      });
    }
  }
  return results;
}

// server/packager.ts
import fs2 from "fs";
import path3 from "path";
import crypto2 from "crypto";
import { spawn } from "child_process";

// server/licensing.ts
import fs from "fs";
import path2 from "path";
import crypto from "crypto";

// server/paths.ts
import path from "path";
import { fileURLToPath } from "url";
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var APP_ROOT = path.resolve(__dirname, "..");
var IS_VERCEL = Boolean(process.env.VERCEL);
var STATIC_DATA_DIR = path.join(APP_ROOT, "data");
var WRITABLE_DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : IS_VERCEL ? path.join("/tmp", "technoschool-data") : STATIC_DATA_DIR;
var CATALOG_PATH = path.join(STATIC_DATA_DIR, "catalog.json");
var USERS_FILE = path.join(WRITABLE_DATA_DIR, "users.json");
var SCHOOLS_FILE = path.join(WRITABLE_DATA_DIR, "schools.json");
var EXAMS_STORE_DIR = path.join(WRITABLE_DATA_DIR, "exams");
var KEYS_FILE = path.join(WRITABLE_DATA_DIR, "license-keys.json");
var DIST_DIR = path.join(APP_ROOT, "dist");

// server/db.ts
import { createClient } from "@supabase/supabase-js";
var client = null;
var initialized = false;
function getSupabaseClient() {
  if (client) return client;
  const url = (process.env.SUPABASE_URL || "").trim();
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
  if (!url || !key) return null;
  client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  return client;
}
function isSupabaseEnabled() {
  return Boolean(getSupabaseClient());
}
async function fetchUsersFromDb() {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb.from("ts_users").select("*").order("created_at", { ascending: true });
  if (error) {
    console.error("[Supabase] fetchUsers error:", error.message);
    return null;
  }
  return (data || []).map((row) => ({
    id: row.id,
    username: row.username,
    email: row.email || void 0,
    fullName: row.full_name,
    passwordHash: row.password_hash,
    role: row.role,
    authProvider: row.auth_provider || "local",
    active: Boolean(row.active),
    createdAt: row.created_at
  }));
}
async function syncUsersToDb(users) {
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    const rows = users.map((u) => ({
      id: u.id,
      username: u.username,
      email: u.email || null,
      full_name: u.fullName,
      password_hash: u.passwordHash,
      role: u.role,
      auth_provider: u.authProvider || "local",
      active: u.active,
      created_at: u.createdAt || (/* @__PURE__ */ new Date()).toISOString()
    }));
    if (rows.length > 0) {
      const { error } = await sb.from("ts_users").upsert(rows, { onConflict: "id" });
      if (error) console.error("[Supabase] upsert users error:", error.message);
    }
    const ids = new Set(users.map((u) => u.id));
    const { data: existing } = await sb.from("ts_users").select("id");
    const toDelete = (existing || []).map((r) => r.id).filter((id) => !ids.has(id));
    if (toDelete.length > 0) {
      await sb.from("ts_users").delete().in("id", toDelete);
    }
  } catch (err) {
    console.error("[Supabase] syncUsers failed:", err.message);
  }
}
async function fetchSchoolsFromDb() {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb.from("ts_schools").select("id, data, created_at").order("created_at", { ascending: false });
  if (error) {
    console.error("[Supabase] fetchSchools error:", error.message);
    return null;
  }
  return (data || []).map((row) => row.data);
}
async function syncSchoolsToDb(schools) {
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    const rows = schools.map((s) => ({
      id: s.id,
      school_name: s.schoolName,
      executive_name: s.executiveName || null,
      order_signature: s.orderSignature || null,
      data: s,
      created_at: s.createdAt || (/* @__PURE__ */ new Date()).toISOString()
    }));
    if (rows.length > 0) {
      const { error } = await sb.from("ts_schools").upsert(rows, { onConflict: "id" });
      if (error) console.error("[Supabase] upsert schools error:", error.message);
    }
    const ids = new Set(schools.map((s) => s.id));
    const { data: existing } = await sb.from("ts_schools").select("id");
    const toDelete = (existing || []).map((r) => r.id).filter((id) => !ids.has(id));
    if (toDelete.length > 0) {
      await sb.from("ts_schools").delete().in("id", toDelete);
    }
  } catch (err) {
    console.error("[Supabase] syncSchools failed:", err.message);
  }
}
async function fetchSettingFromDb(key) {
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data, error } = await sb.from("ts_settings").select("value").eq("key", key).maybeSingle();
  if (error || !data) return null;
  return data.value;
}
async function saveSettingToDb(key, value) {
  const sb = getSupabaseClient();
  if (!sb) return;
  try {
    await sb.from("ts_settings").upsert(
      { key, value, updated_at: (/* @__PURE__ */ new Date()).toISOString() },
      { onConflict: "key" }
    );
  } catch (err) {
    console.error("[Supabase] saveSetting failed:", err.message);
  }
}
async function hydrateFromSupabase(callbacks) {
  if (initialized || !isSupabaseEnabled()) return false;
  initialized = true;
  console.log("[Supabase] Connecting & hydrating database...");
  const [users, schools, keys] = await Promise.all([
    fetchUsersFromDb(),
    fetchSchoolsFromDb(),
    fetchSettingFromDb("license_keypair")
  ]);
  if (users && users.length > 0) {
    callbacks.onUsers(users);
    console.log(`[Supabase] Loaded ${users.length} users.`);
  }
  if (schools && schools.length > 0) {
    callbacks.onSchools(schools);
    console.log(`[Supabase] Loaded ${schools.length} schools.`);
  }
  if (keys) {
    callbacks.onLicenseKeys(keys);
    console.log("[Supabase] Loaded Ed25519 license keypair.");
  }
  return true;
}

// server/licensing.ts
function normalizeMachineId(raw) {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
}
function loadOrCreateKeyPair() {
  if (fs.existsSync(KEYS_FILE)) {
    return JSON.parse(fs.readFileSync(KEYS_FILE, "utf-8"));
  }
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519", {
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" }
  });
  const pair = {
    publicKeyPem: publicKey,
    privateKeyPem: privateKey,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  fs.mkdirSync(path2.dirname(KEYS_FILE), { recursive: true });
  fs.writeFileSync(KEYS_FILE, JSON.stringify(pair, null, 2), "utf-8");
  if (isSupabaseEnabled()) {
    saveSettingToDb("license_keypair", pair).catch(() => {
    });
  }
  return pair;
}
function writeLicenseKeyPairLocal(pair) {
  fs.mkdirSync(path2.dirname(KEYS_FILE), { recursive: true });
  fs.writeFileSync(KEYS_FILE, JSON.stringify(pair, null, 2), "utf-8");
}
function getPublicKeyPem() {
  return loadOrCreateKeyPair().publicKeyPem;
}
function issueLicenseKey(payload) {
  const { privateKeyPem } = loadOrCreateKeyPair();
  const normalized = {
    ...payload,
    machineId: normalizeMachineId(payload.machineId)
  };
  const payloadB64 = Buffer.from(JSON.stringify(normalized), "utf-8").toString("base64url");
  const signature = crypto.sign(null, Buffer.from(payloadB64, "utf-8"), privateKeyPem).toString("base64url");
  return `TS1.${payloadB64}.${signature}`;
}

// server/packager.ts
var OFFLINE_APP_DIR = "E:\\Techno School\\Offline-app";
var BUILDS_ROOT = "D:\\TechnoSchool-Builds";
function buildFallbackChapters(seriesName, gradeLabel, titles, deliverables) {
  const allowPpt = deliverables.has("ppt") || deliverables.has("courseware");
  const allowVideo = deliverables.has("video");
  const allowExam = deliverables.has("exam") || deliverables.has("cbt");
  return titles.map((title, idx) => {
    const chNum = idx + 1;
    return {
      id: `ch-${String(chNum).padStart(2, "0")}`,
      number: chNum,
      title,
      subject: seriesName,
      description: `${seriesName} \u2014 ${gradeLabel}: ${title}`,
      ppt: {
        available: allowPpt,
        slideCount: 4,
        demoSlides: [
          {
            id: `s-${chNum}-1`,
            title,
            subtitle: `${seriesName} \u2022 ${gradeLabel} \u2022 Chapter ${chNum}`,
            bulletPoints: [
              `Introduction & key concepts of ${title}`,
              "Classroom guided demonstration and visual examples",
              "Hands-on practical activity & review"
            ],
            highlightNote: "NEP 2020 & NCF 2023 Aligned Curriculum"
          }
        ]
      },
      video: {
        available: allowVideo,
        durationLabel: "10 mins"
      },
      exam: {
        available: allowExam,
        durationMinutes: 10,
        questionCount: 2,
        demoExam: {
          title: `${title} \u2014 Practice Assessment`,
          durationMinutes: 10,
          passingPercentage: 40,
          questions: [
            {
              id: `q-${chNum}-1`,
              question: `Which topic is covered in ${gradeLabel} Chapter ${chNum}?`,
              options: [title, "Unrelated Topic A", "Unrelated Topic B", "None of the above"],
              correctIndex: 0,
              explanation: `Chapter ${chNum} focuses on "${title}".`
            },
            {
              id: `q-${chNum}-2`,
              question: `Which TechnoSchool series includes "${title}" in ${gradeLabel}?`,
              options: ["Other Series", seriesName, "Archive Only", "None"],
              correctIndex: 1,
              explanation: `This module belongs to the ${seriesName} series.`
            }
          ]
        }
      }
    };
  });
}
function copyDirFiltered(srcDir, destDir, deliverables) {
  if (!fs2.existsSync(srcDir)) return;
  fs2.mkdirSync(destDir, { recursive: true });
  const entries = fs2.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path3.join(srcDir, entry.name);
    const destPath = path3.join(destDir, entry.name);
    if (entry.isDirectory()) {
      const folderLower = entry.name.toLowerCase();
      if (folderLower === "ppt" && !deliverables.has("ppt") && !deliverables.has("courseware")) {
        continue;
      }
      if (folderLower === "video" && !deliverables.has("video")) {
        continue;
      }
      if (folderLower === "cbt" && !deliverables.has("video") && !deliverables.has("cbt")) {
        continue;
      }
      if (folderLower === "pt" && !deliverables.has("exam")) {
        continue;
      }
      if (folderLower === "templates" && !deliverables.has("template") && !deliverables.has("ppt")) {
        continue;
      }
      copyDirFiltered(srcPath, destPath, deliverables);
    } else {
      fs2.copyFileSync(srcPath, destPath);
    }
  }
}
function buildFilteredManifest(order, catalog, stagingContentDir) {
  const deliverables = new Set(order.deliverables);
  const regularManifestPath = path3.join(
    OFFLINE_APP_DIR,
    "src",
    "data",
    "regularRevisedManifest.json"
  );
  const regularClasses = fs2.existsSync(regularManifestPath) ? JSON.parse(fs2.readFileSync(regularManifestPath, "utf-8")) : [];
  const pearlManifestPath = path3.join(OFFLINE_APP_DIR, "content", "pearl-manifest.json");
  const pearlClasses = fs2.existsSync(pearlManifestPath) ? JSON.parse(fs2.readFileSync(pearlManifestPath, "utf-8")) : [];
  const manifest = [];
  const summaryParts = [];
  for (const sel of order.selections) {
    const seriesDef = catalog.series.find((s) => s.id === sel.seriesId);
    if (!seriesDef || sel.grades.length === 0) continue;
    const sortedGrades = [...sel.grades].sort((a, b) => a - b);
    summaryParts.push(`${seriesDef.name} (${sortedGrades.map((g) => `C${g}`).join(", ")})`);
    for (const gradeNum of sortedGrades) {
      const gradeDef = seriesDef.grades.find((g) => g.grade === gradeNum);
      if (!gradeDef) continue;
      if (sel.seriesId === "pearl") {
        const pClass = pearlClasses.find((c) => c.number === gradeNum);
        if (pClass) {
          const cloned = JSON.parse(JSON.stringify(pClass));
          cloned.seriesId = "pearl";
          cloned.seriesName = seriesDef.name;
          manifest.push(cloned);
          if (stagingContentDir) {
            const srcClassDir = path3.join(
              OFFLINE_APP_DIR,
              "content",
              "pearl",
              `class-${String(gradeNum).padStart(2, "0")}`
            );
            const destClassDir = path3.join(
              stagingContentDir,
              "pearl",
              `class-${String(gradeNum).padStart(2, "0")}`
            );
            copyDirFiltered(srcClassDir, destClassDir, deliverables);
            const imgSrc = path3.join(OFFLINE_APP_DIR, "content", "exam-images");
            if (fs2.existsSync(imgSrc)) {
              fs2.cpSync(imgSrc, path3.join(stagingContentDir, "exam-images"), { recursive: true });
            }
          }
          continue;
        }
      }
      if (sel.seriesId === "regular") {
        const regClass = regularClasses.find((c) => c.number === gradeNum);
        if (regClass) {
          const cloned = JSON.parse(JSON.stringify(regClass));
          cloned.id = `${sel.seriesId}-${regClass.id}`;
          cloned.seriesId = sel.seriesId;
          cloned.seriesName = seriesDef.name;
          cloned.chapters = cloned.chapters.map((ch) => ({
            ...ch,
            ppt: {
              ...ch.ppt,
              available: ch.ppt.available && (deliverables.has("ppt") || deliverables.has("courseware"))
            },
            video: {
              ...ch.video,
              available: ch.video.available && deliverables.has("video")
            },
            exam: {
              ...ch.exam,
              available: ch.exam.available && (deliverables.has("exam") || deliverables.has("cbt")),
              cbtExes: deliverables.has("cbt") || deliverables.has("exam") ? ch.exam.cbtExes : []
            }
          }));
          manifest.push(cloned);
          if (stagingContentDir) {
            const srcClassDir = path3.join(
              OFFLINE_APP_DIR,
              "content",
              `class-${String(gradeNum).padStart(2, "0")}`
            );
            const destClassDir = path3.join(
              stagingContentDir,
              `class-${String(gradeNum).padStart(2, "0")}`
            );
            copyDirFiltered(srcClassDir, destClassDir, deliverables);
          }
          continue;
        }
      }
      const richExamPath = path3.join(OFFLINE_APP_DIR, "content", "exams", "new-regular-c1-ch3.json");
      const hasNewRegExam = sel.seriesId === "new-regular" && gradeNum === 1 && fs2.existsSync(richExamPath);
      const loadedRichExam = hasNewRegExam ? JSON.parse(fs2.readFileSync(richExamPath, "utf-8")) : null;
      if (stagingContentDir && hasNewRegExam) {
        const imgSrc = path3.join(OFFLINE_APP_DIR, "content", "exam-images");
        if (fs2.existsSync(imgSrc)) {
          fs2.cpSync(imgSrc, path3.join(stagingContentDir, "exam-images"), { recursive: true });
        }
        const ptSrc = path3.join(
          OFFLINE_APP_DIR,
          "content",
          "class-01",
          "pt",
          "Chapter_3_-_Know_Your_Mouse.exe"
        );
        if (fs2.existsSync(ptSrc)) {
          const ptDestDir = path3.join(stagingContentDir, "class-01", "pt");
          fs2.mkdirSync(ptDestDir, { recursive: true });
          fs2.copyFileSync(ptSrc, path3.join(ptDestDir, "Chapter_3_-_Know_Your_Mouse.exe"));
        }
      }
      const chapters = buildFallbackChapters(
        seriesDef.name,
        gradeDef.label,
        gradeDef.chapters,
        deliverables
      );
      if (loadedRichExam && chapters[2]) {
        chapters[2].exam = {
          ...chapters[2].exam,
          available: deliverables.has("exam"),
          durationMinutes: Number(loadedRichExam.DURATION) || 45,
          questionCount: 23,
          richExam: loadedRichExam,
          ptExePath: "class-01/pt/Chapter_3_-_Know_Your_Mouse.exe"
        };
      }
      manifest.push({
        id: `${sel.seriesId}-grade-${gradeNum}`,
        number: gradeNum,
        name: gradeDef.label,
        seriesId: sel.seriesId,
        seriesName: seriesDef.name,
        levelLabel: gradeDef.levelLabel,
        focusArea: gradeDef.focusArea,
        chapters
      });
    }
  }
  if (order.eliteModuleIds.length > 0) {
    const eliteNames = [];
    order.eliteModuleIds.forEach((modId, idx) => {
      const mod = catalog.eliteModules.find((m) => m.id === modId);
      if (!mod) return;
      eliteNames.push(mod.name);
      manifest.push({
        id: mod.id,
        number: idx + 1,
        name: mod.name,
        seriesId: "elite",
        seriesName: "ELITE",
        levelLabel: mod.levelLabel,
        focusArea: mod.focusArea,
        chapters: buildFallbackChapters("ELITE", mod.name, mod.chapters, deliverables)
      });
    });
    if (eliteNames.length > 0) {
      summaryParts.push(`ELITE (${eliteNames.join(", ")})`);
    }
  }
  const totalChapters = manifest.reduce((sum, c) => sum + c.chapters.length, 0);
  if (order.examAttachments && order.examAttachments.length > 0) {
    if (stagingContentDir) {
      const imgSrc = path3.join(OFFLINE_APP_DIR, "content", "exam-images");
      if (fs2.existsSync(imgSrc)) {
        fs2.cpSync(imgSrc, path3.join(stagingContentDir, "exam-images"), { recursive: true });
      }
    }
    for (const att of order.examAttachments) {
      const targetClass = manifest.find(
        (c) => (c.seriesId === att.seriesId || !c.seriesId && att.seriesId === "regular") && c.number === att.grade
      );
      if (!targetClass || !fs2.existsSync(att.filePath)) continue;
      const chList = att.chapterNumbers && att.chapterNumbers.length > 0 ? att.chapterNumbers : att.chapterNumber ? [att.chapterNumber] : [];
      try {
        const richExam = JSON.parse(fs2.readFileSync(att.filePath, "utf-8"));
        for (const chNum of chList) {
          const targetChapter = targetClass.chapters.find((ch) => ch.number === chNum);
          if (!targetChapter) continue;
          targetChapter.exam = {
            ...targetChapter.exam,
            available: true,
            durationMinutes: att.durationMinutes || targetChapter.exam.durationMinutes,
            questionCount: att.questionCount || targetChapter.exam.questionCount,
            richExam
          };
        }
      } catch {
      }
    }
  }
  return {
    manifest,
    orderedSummary: summaryParts.join(" \u2022 ") || "Custom Selection",
    totalChapters
  };
}
async function packageSchoolExe(jobId, order, catalog, onUpdate) {
  const jobDir = path3.join(BUILDS_ROOT, jobId);
  const stagingContentDir = path3.join(jobDir, "content");
  const outputDir = path3.join(jobDir, "release");
  fs2.mkdirSync(stagingContentDir, { recursive: true });
  fs2.mkdirSync(outputDir, { recursive: true });
  onUpdate({
    status: "staging",
    progress: 20,
    message: "Filtering ordered series & copying offline assets..."
  });
  const { manifest, orderedSummary } = buildFilteredManifest(
    order,
    catalog,
    stagingContentDir
  );
  fs2.writeFileSync(
    path3.join(stagingContentDir, "manifest.json"),
    JSON.stringify(manifest, null, 2),
    "utf-8"
  );
  const offlineUser = order.offlineUsername || "school";
  const offlinePass = order.offlinePassword || "1234";
  const passwordHash = crypto2.createHash("sha256").update(offlinePass).digest("hex");
  fs2.writeFileSync(
    path3.join(stagingContentDir, "school-config.json"),
    JSON.stringify(
      {
        schoolId: order.id || jobId,
        schoolName: order.schoolName,
        orderId: jobId,
        orderedSeriesSummary: orderedSummary,
        generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        auth: {
          username: offlineUser,
          passwordHash
        },
        license: {
          required: true,
          schoolId: order.id || jobId,
          maxSystems: Math.max(1, Number(order.maxSystems) || 30),
          expiresAt: order.licenseExpiry || null,
          publicKeyPem: getPublicKeyPem()
        }
      },
      null,
      2
    ),
    "utf-8"
  );
  onUpdate({
    status: "packaging",
    progress: 50,
    message: `Packaging Windows .exe (${order.installerType.toUpperCase()}) with electron-builder...`
  });
  const safeSlug = order.schoolName.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "School";
  const productName = `TechnoSchool-${safeSlug}`;
  const target = order.dirOnly ? "dir" : order.installerType === "nsis" ? "nsis" : "portable";
  const offlinePkg = JSON.parse(
    fs2.readFileSync(path3.join(OFFLINE_APP_DIR, "package.json"), "utf-8")
  );
  const builderConfig = {
    ...offlinePkg.build || {},
    productName,
    compression: "store",
    directories: {
      ...offlinePkg.build?.directories || {},
      output: outputDir
    },
    extraResources: [
      {
        from: stagingContentDir,
        to: "content",
        filter: ["**/*"]
      }
    ],
    win: {
      ...offlinePkg.build?.win || {},
      target: [target]
    }
  };
  const builderConfigPath = path3.join(jobDir, "electron-builder.json");
  fs2.writeFileSync(builderConfigPath, JSON.stringify(builderConfig, null, 2), "utf-8");
  const safeTempDir = "D:\\temp";
  fs2.mkdirSync(safeTempDir, { recursive: true });
  await new Promise((resolve, reject) => {
    const cmd = `npx.cmd electron-builder --win ${target} --config "${builderConfigPath}"`;
    const child = spawn(cmd, [], {
      cwd: OFFLINE_APP_DIR,
      shell: true,
      env: {
        ...process.env,
        TEMP: safeTempDir,
        TMP: safeTempDir,
        ELECTRON_BUILDER_CACHE: path3.join(safeTempDir, "eb-cache")
      }
    });
    let stderrTail = "";
    child.stdout?.on("data", (chunk) => {
      const text = chunk.toString();
      if (text.includes("building")) {
        onUpdate({ progress: 75, message: "Compiling Windows executable..." });
      }
    });
    child.stderr?.on("data", (chunk) => {
      stderrTail = (stderrTail + chunk.toString()).slice(-1500);
    });
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`electron-builder exited with code ${code}: ${stderrTail}`));
      }
    });
    child.on("error", (err) => reject(err));
  });
  if (order.dirOnly) {
    const unpackedDir = path3.join(outputDir, "win-unpacked");
    if (!fs2.existsSync(unpackedDir)) {
      throw new Error("Build succeeded but win-unpacked folder was not found.");
    }
    onUpdate({
      status: "ready",
      progress: 100,
      message: "Windows app folder (win-unpacked) ready!",
      exePath: unpackedDir,
      exeFileName: "win-unpacked"
    });
    return;
  }
  const exeFiles = fs2.readdirSync(outputDir).filter((f) => f.toLowerCase().endsWith(".exe")).map((f) => path3.join(outputDir, f));
  if (exeFiles.length === 0) {
    throw new Error("Build succeeded but no .exe file was found in output directory.");
  }
  const finalExe = exeFiles[0];
  const stat = fs2.statSync(finalExe);
  onUpdate({
    status: "ready",
    progress: 100,
    message: "Custom Offline .exe is ready for download!",
    exePath: finalExe,
    exeFileName: path3.basename(finalExe),
    exeSizeBytes: stat.size
  });
}
async function runPowerShell(script) {
  await new Promise((resolve, reject) => {
    const child = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], {
      shell: false
    });
    let stderr = "";
    child.stderr?.on("data", (d) => {
      stderr += d.toString();
    });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`PowerShell failed (${code}): ${stderr}`));
    });
    child.on("error", reject);
  });
}
async function packageAndroidBundle(jobId, order, catalog, onUpdate) {
  const jobDir = path3.join(BUILDS_ROOT, jobId);
  const androidRoot = path3.join(jobDir, "android-bundle");
  const stagingContentDir = path3.join(androidRoot, "www", "content");
  const outputDir = path3.join(jobDir, "release");
  fs2.mkdirSync(stagingContentDir, { recursive: true });
  fs2.mkdirSync(outputDir, { recursive: true });
  onUpdate({
    status: "staging",
    progress: 25,
    message: "Staging filtered content & Offline-app web bundle for Android..."
  });
  const { manifest, orderedSummary } = buildFilteredManifest(order, catalog, stagingContentDir);
  fs2.writeFileSync(path3.join(stagingContentDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf-8");
  const offlineUser = order.offlineUsername || "school";
  const offlinePass = order.offlinePassword || "1234";
  const passwordHash = crypto2.createHash("sha256").update(offlinePass).digest("hex");
  fs2.writeFileSync(
    path3.join(stagingContentDir, "school-config.json"),
    JSON.stringify(
      {
        schoolId: order.id || jobId,
        schoolName: order.schoolName,
        orderId: jobId,
        orderedSeriesSummary: orderedSummary,
        generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
        auth: {
          username: offlineUser,
          passwordHash
        },
        license: {
          required: true,
          schoolId: order.id || jobId,
          maxSystems: Math.max(1, Number(order.maxSystems) || 30),
          expiresAt: order.licenseExpiry || null,
          publicKeyPem: getPublicKeyPem()
        }
      },
      null,
      2
    ),
    "utf-8"
  );
  const offlineDist = path3.join(OFFLINE_APP_DIR, "dist");
  if (fs2.existsSync(offlineDist)) {
    fs2.cpSync(offlineDist, path3.join(androidRoot, "www"), { recursive: true });
  }
  const safeSlug = order.schoolName.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 32) || "School";
  fs2.writeFileSync(
    path3.join(androidRoot, "capacitor.config.json"),
    JSON.stringify(
      {
        appId: `in.technoschool.offline.${safeSlug.toLowerCase().replace(/[^a-z0-9]/g, "") || "app"}`,
        appName: `TechnoSchool - ${order.schoolName}`,
        webDir: "www",
        bundledWebRuntime: false
      },
      null,
      2
    ),
    "utf-8"
  );
  onUpdate({
    status: "packaging",
    progress: 70,
    message: "Compressing Android Offline Bundle (.zip)..."
  });
  const zipName = `TechnoSchool-${safeSlug}-Android-Offline.zip`;
  const zipPath = path3.join(outputDir, zipName);
  await runPowerShell(
    `Compress-Archive -Path "${androidRoot}\\*" -DestinationPath "${zipPath}" -Force`
  );
  const stat = fs2.statSync(zipPath);
  onUpdate({
    status: "ready",
    progress: 100,
    message: "Android Offline Bundle (.zip) is ready!",
    exePath: zipPath,
    exeFileName: zipName,
    exeSizeBytes: stat.size
  });
}
async function packageSharedBundle(jobId, schools, representativeOrder, catalog, signature, onUpdate) {
  const jobDir = path3.join(BUILDS_ROOT, jobId);
  const bundleDir = path3.join(jobDir, "shared-bundle");
  const outputDir = path3.join(jobDir, "release");
  fs2.mkdirSync(bundleDir, { recursive: true });
  fs2.mkdirSync(outputDir, { recursive: true });
  await packageSchoolExe(
    `${jobId}-engine`,
    {
      ...representativeOrder,
      schoolName: "TechnoSchool-Shared",
      installerType: "portable",
      dirOnly: true
    },
    catalog,
    (patch) => {
      if (patch.status !== "ready") {
        onUpdate({
          status: patch.status,
          progress: Math.min(75, patch.progress || 30),
          message: patch.message
        });
      }
    }
  );
  onUpdate({
    status: "packaging",
    progress: 82,
    message: `Copying instant-launch app & creating ${schools.length} school shortcut folders...`
  });
  const unpackedSrc = path3.join(BUILDS_ROOT, `${jobId}-engine`, "release", "win-unpacked");
  const sharedAppDir = path3.join(bundleDir, "SharedApp");
  if (!fs2.existsSync(unpackedSrc)) {
    throw new Error("Shared unpacked app folder was not produced.");
  }
  fs2.cpSync(unpackedSrc, sharedAppDir, { recursive: true });
  const unpackedExe = fs2.readdirSync(sharedAppDir).find((f) => f.toLowerCase().endsWith(".exe"));
  if (!unpackedExe) {
    throw new Error("Shared .exe executable was not found in SharedApp.");
  }
  const sharedExeName = "TechnoSchool-Shared.exe";
  if (unpackedExe !== sharedExeName) {
    fs2.renameSync(path3.join(sharedAppDir, unpackedExe), path3.join(sharedAppDir, sharedExeName));
  }
  for (const s of schools) {
    const safeFolder = s.schoolName.replace(/[<>:"/\\|?*]+/g, "").trim() || "School";
    const schoolFolder = path3.join(bundleDir, safeFolder);
    fs2.mkdirSync(schoolFolder, { recursive: true });
    const batContent = `@echo off\r
start "" "%~dp0..\\SharedApp\\${sharedExeName}" --school="${s.schoolName}"\r
`;
    fs2.writeFileSync(path3.join(schoolFolder, `Launch ${safeFolder}.bat`), batContent, "utf-8");
    fs2.writeFileSync(
      path3.join(schoolFolder, "school-info.txt"),
      `School: ${s.schoolName}\r
City: ${s.city || "-"}\r
Shared Order Signature: ${signature}\r
`,
      "utf-8"
    );
    const lnkPath = path3.join(schoolFolder, `Launch ${safeFolder}.lnk`);
    const targetExe = path3.join(sharedAppDir, sharedExeName);
    const psScript = `$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut('${lnkPath.replace(/'/g, "''")}'); $sc.TargetPath = '${targetExe.replace(/'/g, "''")}'; $sc.Arguments = '--school="${s.schoolName.replace(/"/g, "")}"'; $sc.WorkingDirectory = '${sharedAppDir.replace(/'/g, "''")}'; $sc.Save()`;
    await runPowerShell(psScript);
  }
  onUpdate({
    status: "packaging",
    progress: 92,
    message: "Zipping shared .exe + per-school shortcut folders..."
  });
  const zipName = `TechnoSchool-Shared-${signature}.zip`;
  const zipPath = path3.join(outputDir, zipName);
  await runPowerShell(
    `Compress-Archive -Path "${bundleDir}\\*" -DestinationPath "${zipPath}" -Force`
  );
  const stat = fs2.statSync(zipPath);
  onUpdate({
    status: "ready",
    progress: 100,
    message: `Shared bundle ready (${schools.length} school folders + 1 shared .exe)!`,
    exePath: zipPath,
    exeFileName: zipName,
    exeSizeBytes: stat.size
  });
}
function sanitizeWinName(raw, fallback) {
  const cleaned = (raw || "").replace(/[<>:"/\\|?*]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 48);
  return cleaned || fallback;
}
async function zipDirectory(sourceDir, zipPath) {
  const sevenZip = "C:\\Program Files\\7-Zip\\7z.exe";
  if (fs2.existsSync(sevenZip)) {
    await new Promise((resolve, reject) => {
      const child = spawn(sevenZip, ["a", "-tzip", "-mx=1", zipPath, sourceDir], {
        windowsHide: true,
        env: { ...process.env, TEMP: "D:\\temp", TMP: "D:\\temp" }
      });
      let stderr = "";
      child.stderr.on("data", (d) => stderr += d.toString());
      child.on("error", reject);
      child.on("close", (code) => {
        if (code === 0) resolve();
        else reject(new Error(`7-Zip failed (exit ${code}): ${stderr.slice(0, 300)}`));
      });
    });
    return;
  }
  await runPowerShell(
    `Compress-Archive -Path "${sourceDir}" -DestinationPath "${zipPath}" -Force`
  );
}
async function packageExecutiveBulkZip(jobId, executiveName, schools, catalog, onUpdate) {
  if (schools.length === 0) {
    throw new Error(`No schools found for executive "${executiveName}".`);
  }
  const safeExecName = sanitizeWinName(executiveName, "Executive");
  const jobDir = path3.join(BUILDS_ROOT, jobId);
  const execFolder = path3.join(jobDir, safeExecName);
  fs2.mkdirSync(execFolder, { recursive: true });
  const groups = /* @__PURE__ */ new Map();
  for (const s of schools) {
    const key = s.orderSignature || "default";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  const uniqueSignatures = Array.from(groups.keys());
  const defaultExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1e3).toISOString();
  const credentialsLines = [
    `TechnoSchool Offline Suite \u2014 Executive Bulk Package`,
    `Executive: ${executiveName}`,
    `Total Schools: ${schools.length}`,
    `Unique Builds Compiled: ${uniqueSignatures.length}`,
    `Generated: ${(/* @__PURE__ */ new Date()).toISOString()}`,
    `==========================================================`,
    ``
  ];
  const usedFolderNames = /* @__PURE__ */ new Set();
  let processedSchools = 0;
  for (let gIdx = 0; gIdx < uniqueSignatures.length; gIdx++) {
    const sig = uniqueSignatures[gIdx];
    const groupSchools = groups.get(sig);
    const rep = groupSchools[0];
    const engineJobId = `${jobId}-base-${sig.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    onUpdate({
      status: "staging",
      progress: Math.min(60, Math.round(10 + gIdx / uniqueSignatures.length * 45)),
      message: `Building shared engine ${gIdx + 1}/${uniqueSignatures.length} for ${groupSchools.length} school(s)...`
    });
    await packageSchoolExe(
      engineJobId,
      {
        schoolName: "TechnoSchool-App",
        city: rep.city,
        executiveName,
        platform: "win7",
        installerType: "portable",
        dirOnly: true,
        deliverables: rep.deliverables,
        selections: rep.selections,
        eliteModuleIds: rep.eliteModuleIds,
        examAttachments: rep.examAttachments
      },
      catalog,
      (patch) => {
        if (patch.status !== "ready") {
          const next = {
            message: `[Engine ${gIdx + 1}/${uniqueSignatures.length}] ${patch.message || "Building..."}`
          };
          if (patch.status) next.status = patch.status;
          if (typeof patch.progress === "number") next.progress = Math.min(55, patch.progress);
          onUpdate(next);
        }
      }
    );
    const unpackedSrc = path3.join(BUILDS_ROOT, engineJobId, "release", "win-unpacked");
    if (!fs2.existsSync(unpackedSrc)) {
      throw new Error(`Compiled win-unpacked folder missing for signature ${sig}.`);
    }
    const appFolderName = uniqueSignatures.length === 1 ? "_App" : `_App-${sig.replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const sharedAppDest = path3.join(execFolder, appFolderName);
    if (!fs2.existsSync(sharedAppDest)) {
      onUpdate({
        status: "packaging",
        progress: Math.min(72, Math.round(52 + gIdx / uniqueSignatures.length * 18)),
        message: `Copying shared app engine (${appFolderName}) once for ${groupSchools.length} school(s)...`
      });
      fs2.cpSync(unpackedSrc, sharedAppDest, { recursive: true });
    }
    const exeInShared = fs2.readdirSync(sharedAppDest).find((f) => f.toLowerCase().endsWith(".exe") && !f.toLowerCase().includes("uninstall"));
    const sharedExeName = "TechnoSchool.exe";
    if (exeInShared && exeInShared !== sharedExeName) {
      try {
        fs2.renameSync(path3.join(sharedAppDest, exeInShared), path3.join(sharedAppDest, sharedExeName));
      } catch {
      }
    }
    const finalSharedExeName = fs2.existsSync(path3.join(sharedAppDest, sharedExeName)) ? sharedExeName : exeInShared || sharedExeName;
    const sharedExePath = path3.join(sharedAppDest, finalSharedExeName);
    for (const sch of groupSchools) {
      let baseName = sanitizeWinName(sch.schoolName, sch.id);
      let folderName = baseName;
      let suffix = 2;
      while (usedFolderNames.has(folderName.toLowerCase())) {
        folderName = `${baseName} (${suffix++})`;
      }
      usedFolderNames.add(folderName.toLowerCase());
      const schoolDest = path3.join(execFolder, folderName);
      fs2.mkdirSync(schoolDest, { recursive: true });
      onUpdate({
        status: "packaging",
        progress: Math.min(84, Math.round(72 + processedSchools / schools.length * 12)),
        message: `Creating school key & launcher for ${sch.schoolName} (${processedSchools + 1}/${schools.length})...`
      });
      const offlineUser = sch.offlineUsername || "school";
      const offlinePass = sch.offlinePassword || "1234";
      const passwordHash = crypto2.createHash("sha256").update(offlinePass).digest("hex");
      const maxSystems = Math.max(1, Number(sch.maxSystems) || 30);
      const licenseExpiry = sch.licenseExpiry || defaultExpiry;
      const keyFilePath = path3.join(schoolDest, "school-key.json");
      fs2.writeFileSync(
        keyFilePath,
        JSON.stringify(
          {
            schoolId: sch.id,
            schoolName: sch.schoolName,
            city: sch.city || "",
            executiveName: sch.executiveName || executiveName,
            orderId: jobId,
            orderedSeriesSummary: sch.orderedSummary,
            allowedSelections: sch.selections || [],
            generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
            auth: {
              username: offlineUser,
              passwordHash
            },
            license: {
              required: true,
              schoolId: sch.id,
              maxSystems,
              expiresAt: licenseExpiry,
              publicKeyPem: getPublicKeyPem()
            }
          },
          null,
          2
        ),
        "utf-8"
      );
      const batFileName = `Launch ${folderName}.bat`;
      const batContent = `@echo off\r
start "" "%~dp0..\\${appFolderName}\\${finalSharedExeName}" --school-config="%~dp0school-key.json"\r
`;
      fs2.writeFileSync(path3.join(schoolDest, batFileName), batContent, "utf-8");
      try {
        const lnkPath = path3.join(schoolDest, `${folderName}.lnk`);
        const args = `--school-config="${keyFilePath}"`;
        const psScript = `$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut('${lnkPath.replace(/'/g, "''")}'); $sc.TargetPath = '${sharedExePath.replace(/'/g, "''")}'; $sc.Arguments = '${args.replace(/'/g, "''")}'; $sc.WorkingDirectory = '${sharedAppDest.replace(/'/g, "''")}'; $sc.IconLocation = '${sharedExePath.replace(/'/g, "''")},0'; $sc.Save()`;
        await runPowerShell(psScript);
      } catch {
      }
      const activeDevices = (sch.activatedDevices || []).filter((d) => !d.revoked);
      const keyLines = activeDevices.length > 0 ? activeDevices.map(
        (d, i) => `   [PC ${i + 1}] ${d.label || "Lab PC"} (${d.machineId})\r
   Activation Key: ${d.key}`
      ) : [
        `   None issued yet. Open the app on the school PC, copy its Machine ID,`,
        `   then generate the key in Online Portal -> Schools -> ${sch.schoolName}.`
      ];
      credentialsLines.push(
        `${processedSchools + 1}. ${sch.schoolName} (${sch.city || "N/A"})`,
        `   Folder:       ${folderName}\\`,
        `   Shared App:   ${appFolderName}\\${finalSharedExeName}`,
        `   Launcher:     ${folderName}.lnk  /  ${batFileName}`,
        `   Key File:     school-key.json`,
        `   Order:        ${sch.orderedSummary}`,
        `   Offline User: ${offlineUser}`,
        `   Offline Pass: ${offlinePass}`,
        `   Max Systems:  ${maxSystems} PCs`,
        `   Valid Until:  ${licenseExpiry.slice(0, 10)} (365 Days)`,
        `   Activation Keys (${activeDevices.length} / ${maxSystems}):`,
        ...keyLines,
        ``
      );
      processedSchools++;
    }
  }
  fs2.writeFileSync(
    path3.join(execFolder, `${safeExecName}-Logins-And-Limits.txt`),
    credentialsLines.join("\r\n"),
    "utf-8"
  );
  const lockerSrcDir = path3.join(OFFLINE_APP_DIR, "scripts", "locker");
  if (fs2.existsSync(lockerSrcDir)) {
    for (const fileName of [
      "Setup-School-PC.bat",
      "Setup-School-PC.ps1",
      "Lock-App.bat",
      "Lock-App.ps1",
      "Unlock-App.bat",
      "Unlock-App.ps1",
      "EXECUTIVE-SETUP-GUIDE.txt"
    ]) {
      const src = path3.join(lockerSrcDir, fileName);
      if (fs2.existsSync(src)) {
        fs2.copyFileSync(src, path3.join(execFolder, fileName));
      }
    }
  }
  onUpdate({
    status: "packaging",
    progress: 88,
    message: `Zipping ${safeExecName} (${schools.length} school .exe folders)...`
  });
  const zipName = `${safeExecName}.zip`;
  const zipPath = path3.join(jobDir, zipName);
  await zipDirectory(execFolder, zipPath);
  const stat = fs2.statSync(zipPath);
  onUpdate({
    status: "ready",
    progress: 100,
    message: `${safeExecName}.zip ready (${schools.length} schools)!`,
    exePath: zipPath,
    exeFileName: zipName,
    exeSizeBytes: stat.size
  });
}

// server/auth.ts
import crypto4 from "crypto";

// server/users.ts
import fs3 from "fs";
import path4 from "path";
import crypto3 from "crypto";
function hashPassword(password) {
  return crypto3.createHash("sha256").update(password).digest("hex");
}
function toPublicUser(u) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    authProvider: u.authProvider || "local",
    active: u.active,
    createdAt: u.createdAt
  };
}
function loadUsers() {
  if (!fs3.existsSync(USERS_FILE)) {
    const defaultUser = process.env.ADMIN_USER || "admin";
    const defaultPass = process.env.ADMIN_PASS || "techno@2026";
    const seed = [
      {
        id: "USR-001",
        username: defaultUser,
        fullName: "Super Administrator",
        passwordHash: hashPassword(defaultPass),
        role: "super_admin",
        active: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    ];
    saveUsers(seed);
    return seed;
  }
  return JSON.parse(fs3.readFileSync(USERS_FILE, "utf-8"));
}
function saveUsers(users, skipRemote = false) {
  fs3.mkdirSync(path4.dirname(USERS_FILE), { recursive: true });
  fs3.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), "utf-8");
  if (!skipRemote && isSupabaseEnabled()) {
    syncUsersToDb(users).catch(() => {
    });
  }
}
function createUserAccount(params) {
  const users = loadUsers();
  const norm = params.username.trim().toLowerCase();
  const normEmail = params.email ? params.email.trim().toLowerCase() : void 0;
  const isMicrosoftOnly = Boolean(normEmail && !params.password);
  if (!norm || !params.password && !normEmail) {
    throw new Error("Username and password (or Microsoft email) are required.");
  }
  if (users.some((u) => u.username.toLowerCase() === norm)) {
    throw new Error(`Username "${params.username}" already exists.`);
  }
  if (normEmail && users.some((u) => u.email?.toLowerCase() === normEmail)) {
    throw new Error(`Microsoft email "${params.email}" is already linked to an account.`);
  }
  const record = {
    id: `USR-${String(users.length + 1).padStart(3, "0")}-${crypto3.randomBytes(2).toString("hex").toUpperCase()}`,
    username: params.username.trim(),
    email: normEmail,
    fullName: params.fullName.trim() || params.username.trim(),
    passwordHash: hashPassword(params.password || crypto3.randomBytes(24).toString("hex")),
    role: params.role || "admin",
    authProvider: params.authProvider || (isMicrosoftOnly ? "microsoft" : "local"),
    active: true,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  users.push(record);
  saveUsers(users);
  return record;
}

// server/auth.ts
var SESSION_SECRET = process.env.SESSION_SECRET || "technoschool-enterprise-portal-hmac-secret-2026";
function signSession(session) {
  const payload = Buffer.from(JSON.stringify(session), "utf-8").toString("base64url");
  const sig = crypto4.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifyToken(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expected = crypto4.createHmac("sha256", SESSION_SECRET).update(payload).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto4.timingSafeEqual(a, b)) return null;
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
  } catch {
    return null;
  }
}
function extractToken(req) {
  const header = req.headers["x-admin-token"];
  if (typeof header === "string" && header.trim()) return header.trim();
  const queryToken = req.query.token;
  if (typeof queryToken === "string" && queryToken.trim()) return queryToken.trim();
  return null;
}
function getSession(req) {
  const token = extractToken(req);
  if (!token) return null;
  return verifyToken(token);
}
function handleLogin(req, res) {
  const { username, password } = req.body;
  if (!username || !password) {
    res.status(400).json({ error: "Username and password are required." });
    return;
  }
  const users = loadUsers();
  const user = users.find(
    (u) => u.username.toLowerCase() === username.trim().toLowerCase()
  );
  if (!user || user.passwordHash !== hashPassword(password)) {
    res.status(401).json({ error: "Invalid username or password." });
    return;
  }
  if (!user.active) {
    res.status(403).json({ error: "This account is disabled. Contact Super Admin." });
    return;
  }
  const session = {
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role,
    createdAt: Date.now()
  };
  const token = signSession(session);
  res.json({
    ok: true,
    token,
    userId: user.id,
    username: user.username,
    fullName: user.fullName,
    role: user.role
  });
}
function handleLogout(_req, res) {
  res.json({ ok: true });
}
function handleMe(req, res) {
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  res.json({ ok: true, ...session });
}
function requireAuth(req, res, next) {
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ error: "Login required." });
    return;
  }
  next();
}
function requireSuperAdmin(req, res, next) {
  const session = getSession(req);
  if (!session) {
    res.status(401).json({ error: "Login required." });
    return;
  }
  if (session.role !== "super_admin") {
    res.status(403).json({ error: "Super Admin access required." });
    return;
  }
  next();
}

// server/store.ts
import fs4 from "fs";
import path5 from "path";
import crypto5 from "crypto";
function computeOrderSignature(selections, eliteModuleIds, deliverables) {
  const normSel = selections.filter((s) => s.grades.length > 0).map((s) => ({
    seriesId: s.seriesId,
    grades: [...s.grades].sort((a, b) => a - b)
  })).sort((a, b) => a.seriesId.localeCompare(b.seriesId));
  const normElite = [...eliteModuleIds].sort();
  const normDeliv = [...deliverables].sort();
  const raw = JSON.stringify({ normSel, normElite, normDeliv });
  return crypto5.createHash("sha1").update(raw).digest("hex").slice(0, 10).toUpperCase();
}
function loadSchools() {
  if (!fs4.existsSync(SCHOOLS_FILE)) {
    const seed = [
      {
        id: "SCH-001",
        schoolName: "St. Xavier Public School",
        city: "Chennai",
        platform: "win7",
        installerType: "portable",
        deliverables: ["ppt", "video", "exam", "cbt"],
        selections: [{ seriesId: "regular", grades: [1, 2, 3, 4, 5] }],
        eliteModuleIds: [],
        orderSignature: computeOrderSignature(
          [{ seriesId: "regular", grades: [1, 2, 3, 4, 5] }],
          [],
          ["ppt", "video", "exam", "cbt"]
        ),
        orderedSummary: "REGULAR (C1, C2, C3, C4, C5)",
        totalClasses: 5,
        totalChapters: 42,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      {
        id: "SCH-002",
        schoolName: "National Model High School",
        city: "Madurai",
        platform: "win7",
        installerType: "portable",
        deliverables: ["ppt", "video", "exam", "cbt"],
        selections: [{ seriesId: "regular", grades: [1, 2, 3, 4, 5] }],
        eliteModuleIds: [],
        orderSignature: computeOrderSignature(
          [{ seriesId: "regular", grades: [1, 2, 3, 4, 5] }],
          [],
          ["ppt", "video", "exam", "cbt"]
        ),
        orderedSummary: "REGULAR (C1, C2, C3, C4, C5)",
        totalClasses: 5,
        totalChapters: 42,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    ];
    saveSchools(seed);
    return seed;
  }
  return JSON.parse(fs4.readFileSync(SCHOOLS_FILE, "utf-8"));
}
function saveSchools(schools, skipRemote = false) {
  fs4.mkdirSync(path5.dirname(SCHOOLS_FILE), { recursive: true });
  fs4.writeFileSync(SCHOOLS_FILE, JSON.stringify(schools, null, 2), "utf-8");
  if (!skipRemote && isSupabaseEnabled()) {
    syncSchoolsToDb(schools).catch(() => {
    });
  }
}
function generateActivationCode(schoolName) {
  const slug = (schoolName || "SCH").replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 4).padEnd(4, "X");
  const rand = crypto5.randomBytes(2).toString("hex").toUpperCase();
  return `TS-${slug}-${rand}`;
}
function ensureSchoolActivationCode(sch) {
  if (sch.activationCode && sch.activationCode.trim()) return sch.activationCode;
  sch.activationCode = generateActivationCode(sch.schoolName);
  return sch.activationCode;
}
function createSchoolRecord(order, orderedSummary, totalClasses, totalChapters) {
  const schools = loadSchools();
  const slug = order.schoolName.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 10) || "school";
  const record = {
    id: `SCH-${String(schools.length + 1).padStart(3, "0")}-${crypto5.randomBytes(2).toString("hex").toUpperCase()}`,
    schoolName: order.schoolName.trim(),
    city: (order.city || "").trim(),
    executiveName: (order.executiveName || "").trim() || void 0,
    contact: (order.contact || "").trim() || void 0,
    offlineUsername: (order.offlineUsername || slug).trim(),
    offlinePassword: (order.offlinePassword || "1234").trim(),
    activationCode: generateActivationCode(order.schoolName),
    maxSystems: Math.max(1, Number(order.maxSystems) || 30),
    licenseExpiry: order.licenseExpiry || void 0,
    activatedDevices: [],
    platform: order.platform || "win7",
    installerType: order.installerType || "portable",
    deliverables: order.deliverables,
    selections: order.selections,
    eliteModuleIds: order.eliteModuleIds,
    orderSignature: computeOrderSignature(
      order.selections,
      order.eliteModuleIds,
      order.deliverables
    ),
    orderedSummary,
    totalClasses,
    totalChapters,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  schools.unshift(record);
  saveSchools(schools);
  return record;
}
function attachExamToSchool(schoolId, attachment) {
  const schools = loadSchools();
  const idx = schools.findIndex((s) => s.id === schoolId);
  if (idx === -1) return null;
  const existing = schools[idx].examAttachments || [];
  const newChSet = new Set(
    attachment.chapterNumbers && attachment.chapterNumbers.length > 0 ? attachment.chapterNumbers : attachment.chapterNumber ? [attachment.chapterNumber] : []
  );
  const updatedExisting = [];
  for (const a of existing) {
    if (a.seriesId === attachment.seriesId && a.grade === attachment.grade) {
      const aChs = (a.chapterNumbers && a.chapterNumbers.length > 0 ? a.chapterNumbers : a.chapterNumber ? [a.chapterNumber] : []).filter((ch) => !newChSet.has(ch));
      if (aChs.length > 0) {
        updatedExisting.push({ ...a, chapterNumbers: aChs });
      }
    } else {
      updatedExisting.push(a);
    }
  }
  schools[idx].examAttachments = [attachment, ...updatedExisting];
  saveSchools(schools);
  return schools[idx];
}
function removeExamFromSchool(schoolId, attachmentId) {
  const schools = loadSchools();
  const idx = schools.findIndex((s) => s.id === schoolId);
  if (idx === -1) return null;
  schools[idx].examAttachments = (schools[idx].examAttachments || []).filter(
    (a) => a.id !== attachmentId
  );
  saveSchools(schools);
  return schools[idx];
}

// server/key-bundle.ts
import fs5 from "fs";
import path6 from "path";
import crypto6 from "crypto";
import JSZip from "jszip";
var OFFLINE_APP_WIN_DIR = "E:\\Techno School\\Offline-app";
function isLocalExeBuilderAvailable() {
  return process.platform === "win32" && fs5.existsSync(path6.join(OFFLINE_APP_WIN_DIR, "package.json"));
}
function sanitizeName(raw, fallback) {
  const cleaned = (raw || "").replace(/[<>:"/\\|?*]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 48);
  return cleaned || fallback;
}
function buildSchoolKeyJson(sch, jobId) {
  const defaultExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1e3).toISOString();
  const offlineUser = sch.offlineUsername || "school";
  const offlinePass = sch.offlinePassword || "1234";
  const passwordHash = crypto6.createHash("sha256").update(offlinePass).digest("hex");
  const maxSystems = Math.max(1, Number(sch.maxSystems) || 30);
  const licenseExpiry = sch.licenseExpiry || defaultExpiry;
  const activationCode = ensureSchoolActivationCode(sch);
  return {
    offlineUser,
    offlinePass,
    activationCode,
    maxSystems,
    licenseExpiry,
    payload: {
      schoolId: sch.id,
      schoolName: sch.schoolName,
      city: sch.city || "",
      executiveName: sch.executiveName || "",
      orderId: jobId,
      orderedSeriesSummary: sch.orderedSummary,
      allowedSelections: sch.selections || [],
      generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
      activationServerUrl: "https://product.technoschool.in",
      auth: {
        username: offlineUser,
        passwordHash
      },
      license: {
        required: true,
        schoolId: sch.id,
        activationCode,
        maxSystems,
        expiresAt: licenseExpiry,
        publicKeyPem: getPublicKeyPem()
      }
    }
  };
}
async function buildSchoolKeysZip(jobId, bundleTitle, schools, onUpdate) {
  const safeTitle = sanitizeName(bundleTitle, "TechnoSchool");
  const outDir = path6.join(WRITABLE_DATA_DIR, "key-bundles");
  fs5.mkdirSync(outDir, { recursive: true });
  const zip = new JSZip();
  const rootFolder = zip.folder(safeTitle);
  const summaryLines = [
    `TechnoSchool Offline Suite \u2014 School Key Package`,
    `Package:        ${bundleTitle}`,
    `Total Schools:  ${schools.length}`,
    `Generated:      ${(/* @__PURE__ */ new Date()).toISOString()}`,
    `==========================================================`,
    ``,
    `HOW TO USE:`,
    `1. Extract this zip next to the shared _App\\ folder.`,
    `   Example:`,
    `     ${safeTitle}\\`,
    `       _App\\TechnoSchool.exe`,
    `       <School Name>\\school-key.json`,
    `       <School Name>\\Launch <School Name>.bat`,
    `2. Double-click "Launch <School Name>.bat" to open that school.`,
    `3. Activate each lab PC using its Machine ID in the online portal.`,
    ``,
    `SCHOOL LOGINS & LICENSE LIMITS:`,
    `----------------------------------------------------------`,
    ``
  ];
  const usedNames = /* @__PURE__ */ new Set();
  const allSchools = loadSchools();
  let codesUpdated = false;
  schools.forEach((sch, idx) => {
    if (!sch.activationCode) {
      const code = ensureSchoolActivationCode(sch);
      const match = allSchools.find((x) => x.id === sch.id);
      if (match) {
        match.activationCode = code;
        codesUpdated = true;
      }
    }
    let folderName = sanitizeName(sch.schoolName, sch.id);
    let suffix = 2;
    while (usedNames.has(folderName.toLowerCase())) {
      folderName = `${sanitizeName(sch.schoolName, sch.id)} (${suffix++})`;
    }
    usedNames.add(folderName.toLowerCase());
    const keyInfo = buildSchoolKeyJson(sch, jobId);
    const schoolFolder = rootFolder.folder(folderName);
    const batName = `Launch ${folderName}.bat`;
    const batContent = `@echo off\r
start "" "%~dp0..\\_App\\TechnoSchool.exe" --school-config="%~dp0school-key.json"\r
`;
    schoolFolder.file("school-key.json", JSON.stringify(keyInfo.payload, null, 2));
    schoolFolder.file(batName, batContent);
    const activeDevices = (sch.activatedDevices || []).filter((d) => !d.revoked);
    schoolFolder.file(
      "README.txt",
      [
        `School:          ${sch.schoolName}`,
        `City:            ${sch.city || "N/A"}`,
        `Order:           ${sch.orderedSummary}`,
        `Activation Code: ${keyInfo.activationCode}`,
        `System Limit:    ${keyInfo.maxSystems} PCs (${Math.max(0, keyInfo.maxSystems - activeDevices.length)} remaining)`,
        `Valid Until:     ${keyInfo.licenseExpiry.slice(0, 10)} (365 Days)`,
        ``,
        `HOW TO START:`,
        `1. Double-click "${batName}".`,
        `2. Enter the Activation Code above (internet needed once).`,
        `3. Done! Next time it opens straight into your classes offline.`
      ].join("\r\n")
    );
    summaryLines.push(
      `${idx + 1}. ${sch.schoolName} (${sch.city || "N/A"})`,
      `   Order:           ${sch.orderedSummary}`,
      `   Activation Code: ${keyInfo.activationCode}`,
      `   System Limit:    ${keyInfo.maxSystems} PCs (${Math.max(0, keyInfo.maxSystems - activeDevices.length)} remaining)`,
      `   Valid Until:     ${keyInfo.licenseExpiry.slice(0, 10)} (365 Days)`,
      ``
    );
  });
  rootFolder.file(`${safeTitle}-Logins-And-Limits.txt`, summaryLines.join("\r\n"));
  if (codesUpdated) {
    saveSchools(allSchools);
  }
  const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  const zipFileName = `${safeTitle}-School-Keys.zip`;
  const zipPath = path6.join(outDir, `${jobId}-${zipFileName}`);
  fs5.writeFileSync(zipPath, buffer);
  onUpdate({
    status: "ready",
    progress: 100,
    message: `Instant School Key Package ready (${schools.length} school${schools.length === 1 ? "" : "s"})! Pair with shared _App\\ folder.`,
    exePath: zipPath,
    exeFileName: zipFileName,
    exeSizeBytes: buffer.length
  });
}

// server/microsoft.ts
import crypto7 from "crypto";
var STATE_SECRET = process.env.SESSION_SECRET || "technoschool-enterprise-portal-hmac-secret-2026";
function getMicrosoftConfig(req) {
  const clientId = (process.env.MICROSOFT_CLIENT_ID || "").trim();
  const clientSecret = (process.env.MICROSOFT_CLIENT_SECRET || "").trim();
  const tenantId = (process.env.MICROSOFT_TENANT_ID || "common").trim();
  let redirectUri = (process.env.MICROSOFT_REDIRECT_URI || "").trim();
  if (!redirectUri && req) {
    const proto = req.headers["x-forwarded-proto"]?.split(",")[0]?.trim() || req.protocol || "http";
    const host = req.headers["x-forwarded-host"]?.split(",")[0]?.trim() || req.get("host") || "localhost:5174";
    redirectUri = `${proto}://${host}/api/auth/microsoft/callback`;
  }
  const allowedDomains = (process.env.MICROSOFT_ALLOWED_DOMAINS || "").split(",").map((d) => d.trim().toLowerCase().replace(/^@/, "")).filter(Boolean);
  const superAdminEmails = new Set(
    ["isravel@technoschool.in", ...(process.env.MICROSOFT_SUPER_ADMINS || "").split(",")].map((e) => e.trim().toLowerCase()).filter(Boolean)
  );
  return { clientId, clientSecret, tenantId, redirectUri, allowedDomains, superAdminEmails };
}
function isMicrosoftConfigured() {
  const { clientId, clientSecret } = getMicrosoftConfig();
  return Boolean(clientId && clientSecret);
}
function createStateToken() {
  const payload = Buffer.from(
    JSON.stringify({ nonce: crypto7.randomBytes(12).toString("hex"), ts: Date.now() }),
    "utf-8"
  ).toString("base64url");
  const sig = crypto7.createHmac("sha256", STATE_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifyStateToken(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const [payload, sig] = parts;
    const expected = crypto7.createHmac("sha256", STATE_SECRET).update(payload).digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto7.timingSafeEqual(a, b)) return false;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    return Date.now() - data.ts < 15 * 60 * 1e3;
  } catch {
    return false;
  }
}
function handleMicrosoftAuthStart(req, res) {
  const { clientId, clientSecret, tenantId, redirectUri } = getMicrosoftConfig(req);
  if (!clientId || !clientSecret) {
    res.redirect(
      `/?ms_error=${encodeURIComponent(
        "Microsoft Sign-In is not configured yet. Add MICROSOFT_CLIENT_ID and MICROSOFT_CLIENT_SECRET in environment variables."
      )}`
    );
    return;
  }
  const state = createStateToken();
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    response_mode: "query",
    scope: "openid profile email User.Read",
    state,
    prompt: "select_account"
  });
  const authUrl = `https://login.microsoftonline.com/${encodeURIComponent(
    tenantId
  )}/oauth2/v2.0/authorize?${params.toString()}`;
  res.redirect(authUrl);
}
async function handleMicrosoftCallback(req, res) {
  const { error, error_description, code, state } = req.query;
  if (error) {
    res.redirect(
      `/?ms_error=${encodeURIComponent(error_description || error || "Microsoft sign-in cancelled.")}`
    );
    return;
  }
  if (!code || !state || !verifyStateToken(state)) {
    res.redirect(
      `/?ms_error=${encodeURIComponent("Invalid or expired Microsoft login session. Please try again.")}`
    );
    return;
  }
  const { clientId, clientSecret, tenantId, redirectUri, allowedDomains, superAdminEmails } = getMicrosoftConfig(req);
  try {
    const tokenRes = await fetch(
      `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: redirectUri,
          grant_type: "authorization_code",
          scope: "openid profile email User.Read"
        })
      }
    );
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || "Failed to exchange Microsoft token.");
    }
    const meRes = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const profile = await meRes.json();
    if (!meRes.ok) {
      throw new Error("Failed to fetch Microsoft user profile.");
    }
    const email = (profile.mail || profile.userPrincipalName || "").trim().toLowerCase();
    if (!email) {
      throw new Error("Microsoft account did not return an email address.");
    }
    const displayName = (profile.displayName || email.split("@")[0]).trim();
    const users = loadUsers();
    let user = users.find(
      (u) => u.email && u.email.toLowerCase() === email || u.username.toLowerCase() === email
    );
    const isDesignatedSuperAdmin = superAdminEmails.has(email);
    if (!user) {
      const domain = email.split("@")[1] || "";
      const domainAllowed = allowedDomains.length > 0 && allowedDomains.includes(domain.toLowerCase());
      if (!domainAllowed && !isDesignatedSuperAdmin) {
        res.redirect(
          `/?ms_error=${encodeURIComponent(
            `Microsoft account "${email}" is not authorized. Ask Super Admin to add your email in Manage Admins.`
          )}`
        );
        return;
      }
      const newUser = {
        id: `USR-MS-${Date.now().toString(36).toUpperCase()}`,
        username: email,
        email,
        fullName: displayName,
        passwordHash: hashPassword(crypto7.randomBytes(24).toString("hex")),
        role: isDesignatedSuperAdmin ? "super_admin" : "admin",
        authProvider: "microsoft",
        active: true,
        createdAt: (/* @__PURE__ */ new Date()).toISOString()
      };
      users.push(newUser);
      saveUsers(users);
      user = newUser;
    } else if (isDesignatedSuperAdmin && user.role !== "super_admin") {
      user.role = "super_admin";
      saveUsers(users);
    }
    if (!user.active) {
      res.redirect(
        `/?ms_error=${encodeURIComponent("This account is disabled. Contact Super Admin.")}`
      );
      return;
    }
    const sessionToken = signSession({
      userId: user.id,
      username: user.username,
      fullName: user.fullName || displayName,
      role: user.role,
      createdAt: Date.now()
    });
    res.redirect(`/?ms_token=${encodeURIComponent(sessionToken)}`);
  } catch (err) {
    res.redirect(
      `/?ms_error=${encodeURIComponent(err.message || "Microsoft sign-in failed.")}`
    );
  }
}

// server/index.ts
var PORT = Number(process.env.PORT) || 4100;
var OFFLINE_EXAM_IMAGES_DIR = "E:\\Techno School\\Offline-app\\content\\exam-images";
var app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" }));
var dbReadyPromise = null;
app.use(async (_req, _res, next) => {
  if (isSupabaseEnabled()) {
    if (!dbReadyPromise) {
      dbReadyPromise = hydrateFromSupabase({
        onUsers: (users) => saveUsers(users, true),
        onSchools: (schools) => saveSchools(schools, true),
        onLicenseKeys: (pair) => writeLicenseKeyPairLocal(pair)
      });
    }
    try {
      await dbReadyPromise;
    } catch {
    }
  }
  next();
});
var upload = multer({ storage: multer.memoryStorage() });
var jobs = /* @__PURE__ */ new Map();
function loadCatalog() {
  return JSON.parse(fs6.readFileSync(CATALOG_PATH, "utf-8"));
}
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "technoschool-online-api",
    database: isSupabaseEnabled() ? "supabase" : "local-json",
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  });
});
app.post("/api/auth/login", handleLogin);
app.post("/api/auth/logout", handleLogout);
app.get("/api/auth/me", handleMe);
app.get("/api/auth/providers", (_req, res) => {
  res.json({ microsoft: isMicrosoftConfigured() });
});
app.get("/api/auth/microsoft", handleMicrosoftAuthStart);
app.get("/api/auth/microsoft/callback", handleMicrosoftCallback);
app.get("/api/license/order-info", (req, res) => {
  const code = String(req.query.code || "").trim().toUpperCase();
  if (!code) {
    res.status(400).json({ ok: false, error: "Activation Code is required." });
    return;
  }
  const schools = loadSchools();
  const sch = schools.find((s) => ensureSchoolActivationCode(s).toUpperCase() === code);
  if (!sch) {
    res.status(404).json({ ok: false, error: "Invalid Activation Code. School not found." });
    return;
  }
  res.json({
    ok: true,
    schoolName: sch.schoolName,
    city: sch.city || "",
    orderedSeriesSummary: sch.orderedSummary || "",
    selections: sch.selections || []
  });
});
app.post("/api/license/activate", (req, res) => {
  const { schoolId, activationCode, machineId, label } = req.body;
  const code = (activationCode || "").trim().toUpperCase();
  const normId = normalizeMachineId(machineId || "");
  if (!code || !normId) {
    res.status(400).json({ error: "Activation Code and PC Machine ID are required." });
    return;
  }
  const schools = loadSchools();
  let idx = -1;
  if (schoolId) {
    idx = schools.findIndex((s) => s.id === schoolId);
  } else {
    idx = schools.findIndex((s) => ensureSchoolActivationCode(s).toUpperCase() === code);
  }
  if (idx === -1) {
    res.status(404).json({ error: schoolId ? "School not found." : "Invalid Activation Code. Please check the code and try again." });
    return;
  }
  const sch = schools[idx];
  const expectedCode = ensureSchoolActivationCode(sch).toUpperCase();
  if (code !== expectedCode) {
    res.status(403).json({ error: "Invalid Activation Code for this school." });
    return;
  }
  const maxSystems = Math.max(1, Number(sch.maxSystems) || 30);
  const devices = sch.activatedDevices || [];
  const activeDevices = devices.filter((d) => !d.revoked);
  const schoolMeta = {
    schoolId: sch.id,
    schoolName: sch.schoolName,
    city: sch.city || "",
    orderedSeriesSummary: sch.orderedSummary || "",
    allowedSelections: sch.selections || [],
    publicKeyPem: getPublicKeyPem()
  };
  const existing = activeDevices.find((d) => normalizeMachineId(d.machineId) === normId);
  if (existing) {
    res.json({
      ok: true,
      reused: true,
      key: existing.key,
      used: activeDevices.length,
      maxSystems,
      remaining: Math.max(0, maxSystems - activeDevices.length),
      expiresAt: sch.licenseExpiry || null,
      ...schoolMeta
    });
    return;
  }
  if (activeDevices.length >= maxSystems) {
    res.status(403).json({
      error: `All ${maxSystems} system licenses are already used. Contact TechnoSchool to upgrade.`,
      used: activeDevices.length,
      maxSystems,
      remaining: 0
    });
    return;
  }
  const defaultExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1e3).toISOString();
  const expiresAt = sch.licenseExpiry || defaultExpiry;
  const key = issueLicenseKey({
    schoolId: sch.id,
    schoolName: sch.schoolName,
    machineId: normId,
    maxSystems,
    issuedAt: (/* @__PURE__ */ new Date()).toISOString(),
    expiresAt
  });
  const device = {
    id: `DEV-${Date.now()}-${crypto8.randomBytes(2).toString("hex").toUpperCase()}`,
    machineId: normId,
    label: (label || `Lab PC ${activeDevices.length + 1}`).trim(),
    key,
    issuedBy: "activation-code",
    activatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    revoked: false
  };
  sch.activatedDevices = [device, ...devices];
  saveSchools(schools);
  const used = activeDevices.length + 1;
  res.json({
    ok: true,
    reused: false,
    key,
    used,
    maxSystems,
    remaining: Math.max(0, maxSystems - used),
    expiresAt,
    ...schoolMeta
  });
});
app.get("/api/users", requireSuperAdmin, (_req, res) => {
  res.json(loadUsers().map(toPublicUser));
});
app.post("/api/users", requireSuperAdmin, (req, res) => {
  try {
    const { username, email, fullName, password, role } = req.body;
    const created = createUserAccount({
      username,
      email,
      fullName,
      password,
      role: role || "admin"
    });
    res.status(201).json(toPublicUser(created));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
app.patch("/api/users/:id", requireSuperAdmin, (req, res) => {
  const users = loadUsers();
  const idx = users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  const { active } = req.body;
  if (typeof active === "boolean") {
    users[idx].active = active;
  }
  saveUsers(users);
  res.json(toPublicUser(users[idx]));
});
app.delete("/api/users/:id", requireSuperAdmin, (req, res) => {
  const session = getSession(req);
  if (session?.userId === req.params.id) {
    res.status(400).json({ error: "You cannot delete your own active account." });
    return;
  }
  const users = loadUsers().filter((u) => u.id !== req.params.id);
  saveUsers(users);
  res.json({ ok: true });
});
app.get("/api/catalog", requireAuth, (_req, res) => {
  res.json(loadCatalog());
});
app.get("/api/schools", requireAuth, (_req, res) => {
  const schools = loadSchools();
  const groupMap = /* @__PURE__ */ new Map();
  for (const s of schools) {
    const arr = groupMap.get(s.orderSignature) || [];
    arr.push(s);
    groupMap.set(s.orderSignature, arr);
  }
  const sharedGroups = Array.from(groupMap.entries()).filter(([, list]) => list.length > 1).map(([signature, list]) => ({
    signature,
    orderedSummary: list[0].orderedSummary,
    totalClasses: list[0].totalClasses,
    totalChapters: list[0].totalChapters,
    schools: list.map((x) => ({ id: x.id, schoolName: x.schoolName, city: x.city }))
  }));
  res.json({ schools, sharedGroups });
});
app.post("/api/schools", requireSuperAdmin, (req, res) => {
  const order = req.body;
  if (!order.schoolName || !order.schoolName.trim()) {
    res.status(400).json({ error: "School name is required." });
    return;
  }
  if ((!order.selections || order.selections.length === 0) && (!order.eliteModuleIds || order.eliteModuleIds.length === 0)) {
    res.status(400).json({ error: "Select at least one series/class or Elite module." });
    return;
  }
  const catalog = loadCatalog();
  const { manifest, orderedSummary, totalChapters } = buildFilteredManifest(order, catalog);
  const record = createSchoolRecord(order, orderedSummary, manifest.length, totalChapters);
  res.status(201).json(record);
});
app.delete("/api/schools/:id", requireSuperAdmin, (req, res) => {
  const schools = loadSchools();
  const next = schools.filter((s) => s.id !== req.params.id);
  saveSchools(next);
  res.json({ ok: true });
});
app.get("/api/schools/:id/licenses", requireAuth, (req, res) => {
  const schools = loadSchools();
  const sch = schools.find((s) => s.id === req.params.id);
  if (!sch) {
    res.status(404).json({ error: "School not found." });
    return;
  }
  const devices = sch.activatedDevices || [];
  const activeCount = devices.filter((d) => !d.revoked).length;
  res.json({
    schoolId: sch.id,
    maxSystems: sch.maxSystems || 30,
    licenseExpiry: sch.licenseExpiry || null,
    activeCount,
    remainingCount: Math.max(0, (sch.maxSystems || 30) - activeCount),
    devices
  });
});
app.patch("/api/schools/:id/license-limit", requireSuperAdmin, (req, res) => {
  const schools = loadSchools();
  const idx = schools.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "School not found." });
    return;
  }
  const { maxSystems, licenseExpiry } = req.body;
  if (typeof maxSystems === "number" && Number.isFinite(maxSystems) && maxSystems >= 1) {
    schools[idx].maxSystems = Math.floor(maxSystems);
  }
  if (licenseExpiry !== void 0) {
    schools[idx].licenseExpiry = licenseExpiry ? String(licenseExpiry).trim() : void 0;
  }
  saveSchools(schools);
  res.json(schools[idx]);
});
app.post("/api/schools/:id/licenses/issue", requireAuth, (req, res) => {
  const session = getSession(req);
  const schools = loadSchools();
  const idx = schools.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "School not found." });
    return;
  }
  const sch = schools[idx];
  const maxSystems = sch.maxSystems || 30;
  const devices = sch.activatedDevices || [];
  const { machineId, label } = req.body;
  const normId = normalizeMachineId(machineId || "");
  if (!normId || normId.length < 6) {
    res.status(400).json({ error: "Enter a valid Machine ID (e.g., TS-9F4A-2C81-77B0)." });
    return;
  }
  const existing = devices.find((d) => !d.revoked && normalizeMachineId(d.machineId) === normId);
  if (existing) {
    res.json({ device: existing, school: sch, reused: true });
    return;
  }
  const activeCount = devices.filter((d) => !d.revoked).length;
  if (activeCount >= maxSystems) {
    res.status(403).json({
      error: `Seat limit reached (${activeCount} / ${maxSystems}). Cannot activate another PC unless a seat is revoked or limit is increased.`
    });
    return;
  }
  const defaultExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1e3).toISOString();
  const key = issueLicenseKey({
    schoolId: sch.id,
    schoolName: sch.schoolName,
    machineId: normId,
    maxSystems,
    issuedAt: (/* @__PURE__ */ new Date()).toISOString(),
    expiresAt: sch.licenseExpiry || defaultExpiry
  });
  const device = {
    id: `DEV-${Date.now()}-${crypto8.randomBytes(2).toString("hex").toUpperCase()}`,
    machineId: normId,
    label: (label || `Lab PC ${activeCount + 1}`).trim(),
    key,
    issuedBy: session?.username || "admin",
    activatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    revoked: false
  };
  sch.activatedDevices = [device, ...devices];
  saveSchools(schools);
  res.status(201).json({ device, school: sch, reused: false });
});
app.post("/api/schools/:id/licenses/revoke", requireSuperAdmin, (req, res) => {
  const schools = loadSchools();
  const idx = schools.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: "School not found." });
    return;
  }
  const { deviceId } = req.body;
  const devices = schools[idx].activatedDevices || [];
  const dIdx = devices.findIndex((d) => d.id === deviceId);
  if (dIdx === -1) {
    res.status(404).json({ error: "Device record not found." });
    return;
  }
  devices[dIdx].revoked = true;
  devices[dIdx].revokedAt = (/* @__PURE__ */ new Date()).toISOString();
  schools[idx].activatedDevices = devices;
  saveSchools(schools);
  res.json(schools[idx]);
});
app.post("/api/schools/:id/exam-json", requireAuth, async (req, res) => {
  const session = getSession(req);
  const { seriesId, grade, chapterNumber, chapterNumbers, examJson } = req.body;
  const chaptersList = Array.isArray(chapterNumbers) && chapterNumbers.length > 0 ? [...new Set(chapterNumbers.map(Number).filter((n) => n > 0))].sort((a, b) => a - b) : chapterNumber ? [Number(chapterNumber)] : [];
  if (!seriesId || !grade || chaptersList.length === 0 || !examJson || !Array.isArray(examJson.QUESTION_DETAILS)) {
    res.status(400).json({
      error: "Valid seriesId, grade, at least one chapter, and TechnoSchool Exam JSON (with QUESTION_DETAILS) are required."
    });
    return;
  }
  let raw = JSON.stringify(examJson, null, 2);
  const urls = [...new Set(raw.match(/https:\/\/learntechnoschool\.in\/api\/ckeditor-upload-images\/[^"\\]+/g) || [])];
  if (urls.length > 0) {
    fs6.mkdirSync(OFFLINE_EXAM_IMAGES_DIR, { recursive: true });
    for (const u of urls) {
      const name = path7.basename(u);
      const dest = path7.join(OFFLINE_EXAM_IMAGES_DIR, name);
      try {
        if (!fs6.existsSync(dest)) {
          const resp = await fetch(u);
          if (resp.ok) {
            fs6.writeFileSync(dest, Buffer.from(await resp.arrayBuffer()));
          }
        }
        if (fs6.existsSync(dest)) {
          raw = raw.split(u).join(`techno://media/exam-images/${name}`);
        }
      } catch {
      }
    }
  }
  fs6.mkdirSync(EXAMS_STORE_DIR, { recursive: true });
  const attId = `EXM-${Date.now().toString(36).toUpperCase()}`;
  const chTag = chaptersList.join("-");
  const filePath = path7.join(EXAMS_STORE_DIR, `${req.params.id}-${seriesId}-c${grade}-ch${chTag}-${attId}.json`);
  fs6.writeFileSync(filePath, raw, "utf-8");
  const parts = examJson.QUESTION_DETAILS;
  const questionCount = parts.reduce((sum, p) => sum + (p.questions?.length || 0), 0);
  const attachment = {
    id: attId,
    seriesId,
    grade: Number(grade),
    chapterNumber: chaptersList[0],
    chapterNumbers: chaptersList,
    examTitle: String(examJson.EXAM_TITLE || examJson.EXAM_ID || `Chapters ${chaptersList.join(", ")} Exam`),
    questionCount,
    totalMarks: Number(examJson.TOTAL_MARKS) || questionCount,
    durationMinutes: Number(examJson.DURATION) || 45,
    filePath,
    uploadedBy: session?.username || "admin",
    uploadedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  const updated = attachExamToSchool(req.params.id, attachment);
  if (!updated) {
    res.status(404).json({ error: "School not found." });
    return;
  }
  res.json(updated);
});
app.delete("/api/schools/:id/exam-json/:attId", requireAuth, (req, res) => {
  const updated = removeExamFromSchool(req.params.id, req.params.attId);
  if (!updated) {
    res.status(404).json({ error: "School not found." });
    return;
  }
  res.json(updated);
});
app.post("/api/schools/:id/build", requireAuth, (req, res) => {
  const schools = loadSchools();
  const school = schools.find((s) => s.id === req.params.id);
  if (!school) {
    res.status(404).json({ error: "School not found." });
    return;
  }
  const body = req.body || {};
  const platform = body.platform || school.platform || "win7";
  const installerType = body.installerType || school.installerType || "portable";
  const catalog = loadCatalog();
  const jobId = `ORD-${Date.now().toString(36).toUpperCase()}-${crypto8.randomBytes(2).toString("hex").toUpperCase()}`;
  const job = {
    jobId,
    schoolId: school.id,
    schoolName: school.schoolName,
    orderedSummary: school.orderedSummary,
    platform,
    installerType,
    status: "queued",
    progress: 5,
    message: `Queued ${platform.toUpperCase()} build for ${school.schoolName}...`,
    totalClasses: school.totalClasses,
    totalChapters: school.totalChapters,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  jobs.set(jobId, job);
  const orderReq = {
    id: school.id,
    schoolName: school.schoolName,
    city: school.city,
    executiveName: school.executiveName,
    contact: school.contact,
    offlineUsername: school.offlineUsername,
    offlinePassword: school.offlinePassword,
    maxSystems: school.maxSystems || 30,
    licenseExpiry: school.licenseExpiry,
    platform,
    installerType,
    deliverables: school.deliverables,
    selections: school.selections,
    eliteModuleIds: school.eliteModuleIds,
    examAttachments: school.examAttachments
  };
  const onUpdate = (patch) => {
    const current = jobs.get(jobId);
    if (current) jobs.set(jobId, { ...current, ...patch });
  };
  const runner = !isLocalExeBuilderAvailable() ? buildSchoolKeysZip(jobId, school.schoolName, [school], onUpdate) : platform === "android" ? packageAndroidBundle(jobId, orderReq, catalog, onUpdate) : packageSchoolExe(jobId, orderReq, catalog, onUpdate);
  runner.catch((err) => {
    onUpdate({
      status: "error",
      progress: 0,
      message: "Packaging failed.",
      error: err.message
    });
  });
  res.status(202).json(job);
});
app.post("/api/schools/shared-build", requireAuth, (req, res) => {
  const { signature } = req.body;
  const schools = loadSchools().filter((s) => s.orderSignature === signature);
  if (schools.length < 2) {
    res.status(400).json({ error: "Need at least 2 schools with the same order signature." });
    return;
  }
  const rep = schools[0];
  const catalog = loadCatalog();
  const jobId = `SHR-${Date.now().toString(36).toUpperCase()}-${crypto8.randomBytes(2).toString("hex").toUpperCase()}`;
  const job = {
    jobId,
    schoolName: `Shared (${schools.length} Schools)`,
    sharedSchoolNames: schools.map((s) => s.schoolName),
    orderedSummary: rep.orderedSummary,
    platform: "win7",
    installerType: "portable",
    status: "queued",
    progress: 5,
    message: `Queued 1 shared .exe + ${schools.length} school shortcut folders...`,
    totalClasses: rep.totalClasses,
    totalChapters: rep.totalChapters,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  jobs.set(jobId, job);
  const repOrder = {
    schoolName: rep.schoolName,
    city: rep.city,
    platform: "win7",
    installerType: "portable",
    deliverables: rep.deliverables,
    selections: rep.selections,
    eliteModuleIds: rep.eliteModuleIds,
    examAttachments: rep.examAttachments
  };
  const sharedRunner = !isLocalExeBuilderAvailable() ? buildSchoolKeysZip(jobId, `Shared-${rep.orderSignature}`, schools, (patch) => {
    const current = jobs.get(jobId);
    if (current) jobs.set(jobId, { ...current, ...patch });
  }) : packageSharedBundle(
    jobId,
    schools.map((s) => ({ schoolName: s.schoolName, city: s.city })),
    repOrder,
    catalog,
    rep.orderSignature,
    (patch) => {
      const current = jobs.get(jobId);
      if (current) jobs.set(jobId, { ...current, ...patch });
    }
  );
  sharedRunner.catch((err) => {
    const current = jobs.get(jobId);
    if (current) {
      jobs.set(jobId, {
        ...current,
        status: "error",
        progress: 0,
        message: "Shared packaging failed.",
        error: err.message
      });
    }
  });
  res.status(202).json(job);
});
app.post("/api/executives/bulk-download", requireAuth, (req, res) => {
  const { executiveName, schoolIds } = req.body;
  const targetExec = (executiveName || "").trim();
  if (!targetExec) {
    res.status(400).json({ error: "Executive name is required." });
    return;
  }
  let schools = loadSchools().filter(
    (s) => (s.executiveName || "").trim().toLowerCase() === targetExec.toLowerCase()
  );
  if (Array.isArray(schoolIds) && schoolIds.length > 0) {
    const idSet = new Set(schoolIds);
    schools = schools.filter((s) => idSet.has(s.id));
  }
  if (schools.length === 0) {
    res.status(404).json({ error: `No matching schools found for executive "${targetExec}".` });
    return;
  }
  const safeSlug = targetExec.replace(/[^a-zA-Z0-9]+/g, "").toUpperCase().slice(0, 12) || "EXEC";
  const catalog = loadCatalog();
  const jobId = `EXEC-${safeSlug}-${Date.now().toString(36).toUpperCase()}`;
  const job = {
    jobId,
    schoolName: `${targetExec} (${schools.length} Schools)`,
    sharedSchoolNames: schools.map((s) => s.schoolName),
    orderedSummary: `Executive Bulk Zip \u2014 ${schools.length} School EXE(s)`,
    platform: "win7",
    installerType: "portable",
    status: "queued",
    progress: 5,
    message: `Queued bulk .zip build for ${targetExec} (${schools.length} schools)...`,
    totalClasses: schools.reduce((sum, s) => sum + (s.totalClasses || 0), 0),
    totalChapters: schools.reduce((sum, s) => sum + (s.totalChapters || 0), 0),
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  jobs.set(jobId, job);
  const execRunner = !isLocalExeBuilderAvailable() ? buildSchoolKeysZip(jobId, targetExec, schools, (patch) => {
    const current = jobs.get(jobId);
    if (current) jobs.set(jobId, { ...current, ...patch });
  }) : packageExecutiveBulkZip(jobId, targetExec, schools, catalog, (patch) => {
    const current = jobs.get(jobId);
    if (current) jobs.set(jobId, { ...current, ...patch });
  });
  execRunner.catch((err) => {
    const current = jobs.get(jobId);
    if (current) {
      jobs.set(jobId, {
        ...current,
        status: "error",
        progress: 0,
        message: "Executive bulk packaging failed.",
        error: err.message
      });
    }
  });
  res.status(202).json(job);
});
app.get("/api/orders/template.xlsx", requireSuperAdmin, (_req, res) => {
  const catalog = loadCatalog();
  const buf = generateOrderTemplateBuffer(catalog);
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", 'attachment; filename="TechnoSchool_Order_Template.xlsx"');
  res.send(buf);
});
app.post("/api/orders/import-excel", requireSuperAdmin, upload.single("file"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No Excel file uploaded." });
    return;
  }
  try {
    const catalog = loadCatalog();
    const bulkRows = parseBulkSchoolsExcelBuffer(req.file.buffer, catalog);
    if (bulkRows.length > 0) {
      const created = [];
      for (const r of bulkRows) {
        const orderReq = {
          schoolName: r.schoolName,
          city: r.city,
          executiveName: r.executiveName,
          maxSystems: r.maxSystems || 30,
          platform: r.platform,
          installerType: "portable",
          deliverables: r.deliverables,
          selections: r.selections,
          eliteModuleIds: r.eliteModuleIds
        };
        const { manifest, orderedSummary, totalChapters } = buildFilteredManifest(orderReq, catalog);
        created.push(createSchoolRecord(orderReq, orderedSummary, manifest.length, totalChapters));
      }
      res.json({ mode: "bulk", count: created.length, schools: created });
      return;
    }
    const parsed = parseOrderExcelBuffer(req.file.buffer, catalog);
    res.json({ mode: "single", ...parsed });
  } catch (err) {
    res.status(400).json({ error: err.message || "Failed to parse Excel file." });
  }
});
app.post("/api/schools/import-bulk-excel", requireSuperAdmin, upload.single("file"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No Excel file uploaded." });
    return;
  }
  try {
    const catalog = loadCatalog();
    const rows = parseBulkSchoolsExcelBuffer(req.file.buffer, catalog);
    if (rows.length === 0) {
      res.status(400).json({ error: "No valid school rows found in Excel." });
      return;
    }
    const created = [];
    for (const r of rows) {
      const orderReq = {
        schoolName: r.schoolName,
        city: r.city,
        executiveName: r.executiveName,
        maxSystems: r.maxSystems || 30,
        platform: r.platform,
        installerType: "portable",
        deliverables: r.deliverables,
        selections: r.selections,
        eliteModuleIds: r.eliteModuleIds
      };
      const { manifest, orderedSummary, totalChapters } = buildFilteredManifest(orderReq, catalog);
      const rec = createSchoolRecord(orderReq, orderedSummary, manifest.length, totalChapters);
      created.push(rec);
    }
    res.status(201).json({ count: created.length, schools: created });
  } catch (err) {
    res.status(400).json({ error: err.message || "Failed to import schools Excel." });
  }
});
app.get("/api/builds", requireAuth, (_req, res) => {
  const list = Array.from(jobs.values()).sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt)
  );
  res.json(list);
});
app.get("/api/builds/:jobId/status", requireAuth, (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) {
    res.status(404).json({ error: "Build job not found." });
    return;
  }
  res.json(job);
});
app.get("/api/builds/:jobId/download", requireAuth, (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job || job.status !== "ready" || !job.exePath || !fs6.existsSync(job.exePath)) {
    res.status(404).json({ error: "Executable not ready or missing." });
    return;
  }
  res.download(job.exePath, job.exeFileName || "TechnoSchool-Offline.exe");
});
app.post("/api/builds/:jobId/reveal", requireAuth, (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job || job.status !== "ready" || !job.exePath || !fs6.existsSync(job.exePath)) {
    res.status(404).json({ error: "File not ready or missing on disk." });
    return;
  }
  if (process.platform !== "win32") {
    res.json({ ok: true, remote: true, fileName: job.exeFileName });
    return;
  }
  try {
    spawn2("explorer.exe", [`/select,${job.exePath}`], { detached: true, stdio: "ignore" }).unref();
    res.json({ ok: true, path: job.exePath });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to open File Explorer." });
  }
});
if (!IS_VERCEL && fs6.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
}
if (!IS_VERCEL) {
  app.listen(PORT, () => {
    console.log(`TechnoSchool Online-app server running on http://localhost:${PORT}`);
  });
}
var index_default = app;
export {
  index_default as default
};
