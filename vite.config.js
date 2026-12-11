import {defineConfig} from 'vite'
import {palettes} from './src/palettes-data.js'
import {headScript} from './src/appearance.js'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import {fileURLToPath,URL} from 'node:url'
export default defineConfig({plugins:[{name:"chord-appearance-before-paint",transformIndexHtml:{order:"pre",handler:()=>[{tag:"script",children:headScript(palettes),injectTo:"head-prepend"}]}},react(),tailwindcss()],resolve:{alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}}})
