import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import { App } from './App';

// 获取应用根 DOM 节点并挂载 React 19 根实例
const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('未找到 ID 为 root 的 DOM 容器节点');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>
);
