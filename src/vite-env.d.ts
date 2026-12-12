/// <reference types="vite/client" />

// Vite 客户端环境变量强类型声明
interface ImportMetaEnv {
  readonly VITE_GLM_FREE_KEY?: string;
}

// 扩展全局 ImportMeta 接口
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
