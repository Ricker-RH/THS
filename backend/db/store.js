// db/store.js — JSON 文件存储工具
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = join(__dirname, '..', '..', 'data');

function getFilePath(name) {
  return join(DATA_DIR, `${name}.json`);
}

function readStore(name, defaultValue = []) {
  const path = getFilePath(name);
  if (!existsSync(path)) {
    writeFileSync(path, JSON.stringify(defaultValue, null, 2), 'utf-8');
    return defaultValue;
  }
  try {
    return JSON.parse(readFileSync(path, 'utf-8'));
  } catch {
    return defaultValue;
  }
}

function writeStore(name, data) {
  const path = getFilePath(name);
  writeFileSync(path, JSON.stringify(data, null, 2), 'utf-8');
}

// 会话存储
export function getSessions() {
  return readStore('sessions', []);
}

export function saveSession(session) {
  const sessions = getSessions();
  const idx = sessions.findIndex(s => s.id === session.id);
  if (idx >= 0) {
    sessions[idx] = { ...sessions[idx], ...session, updated_at: new Date().toISOString() };
  } else {
    sessions.unshift({ ...session, created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
  }
  writeStore('sessions', sessions);
  return session;
}

export function getSession(id) {
  const sessions = getSessions();
  return sessions.find(s => s.id === id) || null;
}

export function deleteSession(id) {
  const sessions = getSessions().filter(s => s.id !== id);
  writeStore('sessions', sessions);
}

// 报告存储
export function getReports() {
  return readStore('reports', []);
}

export function saveReport(report) {
  const reports = getReports();
  const idx = reports.findIndex(r => r.id === report.id);
  if (idx >= 0) {
    reports[idx] = { ...reports[idx], ...report };
  } else {
    reports.unshift({ ...report, created_at: new Date().toISOString() });
  }
  writeStore('reports', reports);
  return report;
}

export function getReport(id) {
  const reports = getReports();
  return reports.find(r => r.id === id) || null;
}

// 任务存储
export function getTasks() {
  return readStore('tasks', []);
}

export function saveTask(task) {
  const tasks = getTasks();
  const idx = tasks.findIndex(t => t.id === task.id);
  if (idx >= 0) {
    tasks[idx] = { ...tasks[idx], ...task };
  } else {
    tasks.unshift({ ...task, created_at: new Date().toISOString() });
  }
  writeStore('tasks', tasks);
  return task;
}
