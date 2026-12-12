import { useState } from 'react';
import { BookOpen, CheckCircle, XCircle } from 'lucide-react';
import ConfigPanel from './components/ConfigPanel';
import SyncPanel from './components/SyncPanel';
import LogPanel from './components/LogPanel';
import { useAppStore } from './store';

function App() {
  const [activeTab, setActiveTab] = useState<'sync' | 'config' | 'logs'>('sync');
  const { config, isWatching } = useAppStore();

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
      {/* Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-700 rounded-lg flex items-center justify-center shadow-lg">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">
                Koi2Notion
              </h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                同步 Kindle 笔记到 Notion
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isWatching && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-green-50 dark:bg-green-900/20 rounded-full">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-sm font-medium text-green-700 dark:text-green-400">
                  监听中
                </span>
              </div>
            )}

            {config ? (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/20 rounded-full">
                <CheckCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span className="text-sm font-medium text-blue-700 dark:text-blue-400">
                  已配置
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-amber-50 dark:bg-amber-900/20 rounded-full">
                <XCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span className="text-sm font-medium text-amber-700 dark:text-amber-400">
                  未配置
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="px-6 flex gap-1 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={() => setActiveTab('sync')}
            className={`px-4 py-3 text-sm font-medium transition-colors relative ${
              activeTab === 'sync'
                ? 'text-primary-600 dark:text-primary-400'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
            }`}
          >
            同步
            {activeTab === 'sync' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-600 dark:bg-primary-400"></div>
            )}
          </button>

          <button
            onClick={() => setActiveTab('config')}
            className={`px-4 py-3 text-sm font-medium transition-colors relative ${
              activeTab === 'config'
                ? 'text-primary-600 dark:text-primary-400'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
            }`}
          >
            配置
            {activeTab === 'config' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-600 dark:bg-primary-400"></div>
            )}
          </button>

          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-3 text-sm font-medium transition-colors relative ${
              activeTab === 'logs'
                ? 'text-primary-600 dark:text-primary-400'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
            }`}
          >
            日志
            {activeTab === 'logs' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-600 dark:bg-primary-400"></div>
            )}
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-hidden">
        {activeTab === 'sync' && <SyncPanel />}
        {activeTab === 'config' && <ConfigPanel />}
        {activeTab === 'logs' && <LogPanel />}
      </main>
    </div>
  );
}

export default App;
