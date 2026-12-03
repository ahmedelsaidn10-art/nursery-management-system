import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

const projectRoot = process.cwd();
const sourceRoot = resolve(projectRoot, 'src');

const pages = [
  'index.html',
  'pages/login.html',
  'pages/register.html',
  'pages/dashboard.html',
  'pages/employees.html',
  'pages/teachers.html',
  'pages/children.html',
  'pages/classes.html',
  'pages/attendance.html',
  'pages/reports.html',
  'pages/profile.html',
  'pages/404.html',
];

export default defineConfig({
  root: sourceRoot,
  envDir: projectRoot,
  publicDir: resolve(projectRoot, 'public'),
  plugins: [tailwindcss()],
  build: {
    outDir: resolve(projectRoot, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: Object.fromEntries(
        pages.map((page) => [page.replaceAll('/', '-').replace('.html', ''), resolve(sourceRoot, page)]),
      ),
    },
  },
});
