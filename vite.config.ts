import { paraglideVitePlugin } from '@inlang/paraglide-js'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react-swc'
import { ensureFileHasDefautCode } from './plugins/defaultFeatureFileContent'
import path from 'path'
import fs from 'fs'
import { defaultCodeFeature } from './plugins/default-code'

function ServeUploadsPlugin(): Plugin {
  return {
    name: 'serve-backend-uploads',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url && req.url.startsWith('/uploads/')) {
          try {
            const rawUrl = req.url.replace(/^\/uploads\//, '').split('?')[0]
            const relativePath = decodeURIComponent(rawUrl)
            const filePath = path.resolve(
              __dirname,
              '../backend-smart-recruitment/uploads',
              relativePath,
            )
            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
              const ext = path.extname(filePath).toLowerCase()
              const contentType =
                ext === '.pdf'
                  ? 'application/pdf'
                  : ext === '.docx'
                    ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                    : ext === '.png'
                      ? 'image/png'
                      : ext === '.jpg' || ext === '.jpeg'
                        ? 'image/jpeg'
                        : ext === '.webp'
                          ? 'image/webp'
                          : 'application/octet-stream'
              res.setHeader('Content-Type', contentType)
              res.setHeader('Content-Disposition', 'inline')
              fs.createReadStream(filePath).pipe(res)
              return
            }
          } catch {
            // fallback
          }
        }
        next()
      })
    },
  }
}

function DefaultFileContentPlugin(): Plugin {
  return {
    name: 'vite-plugin-default-file-content',
    handleHotUpdate({ file }) {
      if (file.endsWith('.ts') || file.endsWith('.tsx')) {
        const fileName = path.basename(file, path.extname(file))
        const functionName = fileName
          .split(/[-_]/)
          .map(
            (word) =>
              word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
          )
          .join('')

        const targetDirs = [
          path.resolve(__dirname, 'src/presentation/features'),
        ]

        ensureFileHasDefautCode(
          file,
          defaultCodeFeature(functionName),
          targetDirs,
        )
      }
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    proxy: {
      '/api/v1/email-cv': {
        target:
          loadEnv(mode, process.cwd(), '').VITE_APP_API_URL ||
          'http://localhost:8000',
        changeOrigin: true,
        timeout: 310000,
        proxyTimeout: 310000,
      },
    },
  },
  plugins: [
    paraglideVitePlugin({
      project: './project.inlang',
      outdir: './src/paraglide',
    }),
    tanstackRouter({
      target: 'react',
      autoCodeSplitting: true,
    }),
    react(),
    tailwindcss(),
    ServeUploadsPlugin(),
    DefaultFileContentPlugin(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@paraglide': path.resolve(__dirname, './src/paraglide'),
      '@shared': path.resolve(__dirname, './src/shared'),
      '@application': path.resolve(__dirname, './src/application'),
      '@domain': path.resolve(__dirname, './src/domain'),
      '@infrastructure': path.resolve(__dirname, './src/infrastructure'),
      '@presentation': path.resolve(__dirname, './src/presentation'),
    },
  },
}))
