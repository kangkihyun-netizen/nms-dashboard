export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'nms-bg': '#0a0e1a',
        'nms-panel': '#0f1629',
        'nms-border': '#1e2d4a',
        'nms-text': '#c8d6f0',
        'nms-muted': '#4a6080',
        'status-up': '#00d084',
        'status-down': '#ff4757',
        'status-warning': '#ffa502',
        'status-unknown': '#747d8c',
      }
    }
  },
  plugins: []
}
