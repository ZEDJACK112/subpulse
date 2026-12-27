import React from 'react';
import { getDesktopDataFilePath, openDesktopDataFolder } from '../utils/storage';

interface ErrorBoundaryState {
  message: string | null;
}

/** 页面出错时的兜底：说明数据文件在哪、怎么恢复，而不是留一片空白 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { message: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { message: error instanceof Error ? error.message : String(error) };
  }

  render() {
    if (this.state.message === null) return this.props.children;
    const dataPath = getDesktopDataFilePath();
    return (
      <div className="sp-app min-h-screen flex items-center justify-center p-6 text-slate-900 dark:text-slate-100">
        <div className="sp-card max-w-xl w-full p-6 space-y-4 text-sm">
          <h1 className="text-xl font-medium">页面打不开，可能是数据里有一条不对</h1>
          <p>这个画面本身不会改动你的数据。</p>
          {dataPath && (
            <p className="break-all">
              数据文件：<span className="font-mono">{dataPath}</span>
              <br />
              先把它拷一份留底，再关掉软件，用之前导出的 JSON 备份替换它（文件名保持 subpulse-data.json），重新打开。
            </p>
          )}
          <p className="text-slate-500 dark:text-slate-400 break-all">错误信息：{this.state.message}</p>
          <div className="flex gap-2">
            <button className="sp-btn-primary px-4 py-2 font-medium" onClick={() => window.location.reload()}>
              重新加载
            </button>
            {dataPath && (
              <button className="sp-btn-secondary px-4 py-2 font-medium" onClick={() => openDesktopDataFolder()}>
                打开文件位置
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
