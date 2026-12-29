import { AppsScriptSettings } from '../types';

export interface AppsScriptUploadParams {
  settings: AppsScriptSettings;
  folderSegments: string[];
  fileName: string;
  mimeType: string;
  dataUrl: string;
}

export interface AppsScriptUploadResult {
  ok: boolean;
  storageMode: 'apps_script' | 'local';
  fileName: string;
  mimeType: string;
  dataUrl: string;
  driveUrl?: string;
  driveFileId?: string;
  driveFolderPath: string;
  errorMessage?: string;
}

export function sanitizeFolderSegment(name: string): string {
  return name
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'Tanpa_Nama';
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Gagal membaca berkas.'));
      }
    };
    reader.onerror = () => reject(new Error('Berkas tidak dapat dibaca.'));
    reader.readAsDataURL(file);
  });
}

function extractBase64FromDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], base64: match[2] };
  }
  const utfMatch = dataUrl.match(/^data:([^,]+),(.+)$/);
  if (utfMatch) {
    const raw = decodeURIComponent(utfMatch[2]);
    const b64 = btoa(unescape(encodeURIComponent(raw)));
    return { mimeType: utfMatch[1].split(';')[0] || 'text/plain', base64: b64 };
  }
  return { mimeType: 'application/octet-stream', base64: dataUrl };
}

export async function testAppsScriptConnection(
  settings: AppsScriptSettings,
): Promise<{ ok: boolean; message: string }> {
  const url = settings.webAppUrl.trim();
  if (!url) {
    return { ok: false, message: 'URL Web App Google Apps Script belum diisi.' };
  }
  if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(url)) {
    return {
      ok: false,
      message: 'Format URL harus berakhiran /exec dari deploy Web App script.google.com.',
    };
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'ping',
        token: settings.secretToken?.trim() || '',
        rootFolderId: settings.rootFolderId.trim(),
        rootFolderName: sanitizeFolderSegment(settings.rootFolderName || 'Arsip_AlMizan_EduSuite'),
      }),
    });

    const text = await response.text();
    const parsed = JSON.parse(text) as { ok?: boolean; message?: string; folderName?: string };
    if (!parsed.ok) {
      return {
        ok: false,
        message: parsed.message || 'Endpoint Apps Script menolak permintaan (cek token / izin akses).',
      };
    }
    return {
      ok: true,
      message: parsed.folderName
        ? `Terhubung ke Google Drive folder "${parsed.folderName}".`
        : parsed.message || 'Koneksi Google Apps Script aktif.',
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Koneksi gagal';
    return {
      ok: false,
      message: `Tidak dapat menghubungi Apps Script (${msg}). Pastikan deploy diset "Siapa saja / Anyone".`,
    };
  }
}

export async function uploadFileToAppsScript(
  params: AppsScriptUploadParams,
): Promise<AppsScriptUploadResult> {
  const cleanSegments = params.folderSegments.map(sanitizeFolderSegment);
  const folderPath = [
    sanitizeFolderSegment(params.settings.rootFolderName || 'Arsip_AlMizan_EduSuite'),
    ...cleanSegments,
  ].join('/');

  const url = params.settings.webAppUrl.trim();
  if (!params.settings.enabled || !url) {
    return {
      ok: true,
      storageMode: 'local',
      fileName: params.fileName,
      mimeType: params.mimeType,
      dataUrl: params.dataUrl,
      driveFolderPath: folderPath,
    };
  }

  try {
    const { mimeType, base64 } = extractBase64FromDataUrl(params.dataUrl);
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'uploadFile',
        token: params.settings.secretToken?.trim() || '',
        rootFolderId: params.settings.rootFolderId.trim(),
        rootFolderName: sanitizeFolderSegment(
          params.settings.rootFolderName || 'Arsip_AlMizan_EduSuite',
        ),
        folderSegments: cleanSegments,
        fileName: params.fileName,
        mimeType: params.mimeType || mimeType,
        base64Data: base64,
      }),
    });

    const text = await response.text();
    const parsed = JSON.parse(text) as {
      ok?: boolean;
      fileId?: string;
      fileUrl?: string;
      folderPath?: string;
      message?: string;
    };

    if (!parsed.ok || !parsed.fileUrl) {
      return {
        ok: false,
        storageMode: 'local',
        fileName: params.fileName,
        mimeType: params.mimeType,
        dataUrl: params.dataUrl,
        driveFolderPath: folderPath,
        errorMessage: parsed.message || 'Gagal menyimpan berkas ke Google Drive via Apps Script.',
      };
    }

    return {
      ok: true,
      storageMode: 'apps_script',
      fileName: params.fileName,
      mimeType: params.mimeType,
      dataUrl: params.dataUrl,
      driveUrl: parsed.fileUrl,
      driveFileId: parsed.fileId,
      driveFolderPath: parsed.folderPath || folderPath,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal terhubung ke Apps Script';
    return {
      ok: false,
      storageMode: 'local',
      fileName: params.fileName,
      mimeType: params.mimeType,
      dataUrl: params.dataUrl,
      driveFolderPath: folderPath,
      errorMessage: `${msg} (disimpan lokal sebagai cadangan)`,
    };
  }
}

export const APPS_SCRIPT_CODE_TEMPLATE = `/**
 * Tarbiyatul Qur'an — Global Google Drive Storage Bridge (PPDB & Bukti Transfer)
 * 1. Buka https://script.google.com -> Project Baru -> Tempel seluruh kode ini.
 * 2. Klik Deploy -> New deployment -> Type: Web app.
 * 3. Execute as: Me | Who has access: Anyone (Siapa saja).
 * 4. Salin URL Web App (/exec) lalu tempel ke menu Pengaturan Penyimpanan Apps Script.
 */

var DEFAULT_SECRET_TOKEN = ''; // Opsional: samakan dengan Token Keamanan di aplikasi

function doGet(e) {
  return jsonResponse_({
    ok: true,
    service: 'Tarbiyatul Qur\'an Drive Storage',
    timestamp: new Date().toISOString(),
  });
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(raw);

    if (DEFAULT_SECRET_TOKEN && body.token !== DEFAULT_SECRET_TOKEN) {
      return jsonResponse_({ ok: false, message: 'Token keamanan tidak valid.' });
    }

    var rootFolder = resolveRootFolder_(body.rootFolderId, body.rootFolderName);

    if (body.action === 'ping') {
      return jsonResponse_({
        ok: true,
        folderId: rootFolder.getId(),
        folderName: rootFolder.getName(),
        message: 'Koneksi Google Drive siap digunakan.',
      });
    }

    if (body.action === 'uploadFile') {
      var segments = Array.isArray(body.folderSegments) ? body.folderSegments : [];
      var targetFolder = rootFolder;
      var pathParts = [rootFolder.getName()];

      for (var i = 0; i < segments.length; i++) {
        var seg = String(segments[i] || '').replace(/[\\\\/:*?"<>|]/g, '-').trim();
        if (!seg) continue;
        targetFolder = getOrCreateSubFolder_(targetFolder, seg);
        pathParts.push(seg);
      }

      var fileName = String(body.fileName || ('lampiran_' + Date.now()));
      var mimeType = String(body.mimeType || 'application/octet-stream');
      var bytes = Utilities.base64Decode(String(body.base64Data || ''));
      var blob = Utilities.newBlob(bytes, mimeType, fileName);
      var created = targetFolder.createFile(blob);

      return jsonResponse_({
        ok: true,
        fileId: created.getId(),
        fileUrl: created.getUrl(),
        folderId: targetFolder.getId(),
        folderPath: pathParts.join('/'),
      });
    }

    return jsonResponse_({ ok: false, message: 'Action tidak dikenali.' });
  } catch (err) {
    return jsonResponse_({ ok: false, message: String(err) });
  }
}

function resolveRootFolder_(folderId, folderName) {
  if (folderId && String(folderId).trim() !== '') {
    return DriveApp.getFolderById(String(folderId).trim());
  }
  var name = String(folderName || 'Arsip_AlMizan_EduSuite').trim();
  return getOrCreateSubFolder_(DriveApp.getRootFolder(), name);
}

function getOrCreateSubFolder_(parent, name) {
  var existing = parent.getFoldersByName(name);
  if (existing.hasNext()) {
    return existing.next();
  }
  return parent.createFolder(name);
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
`;
