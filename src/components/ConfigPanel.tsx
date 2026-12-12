import { useState, useEffect } from 'react';
import { Save, FolderOpen, TestTube, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { useAppStore } from '@/store';
import { Config } from '@/types';
import { NotionClient } from '@/utils/notion';

export default function ConfigPanel() {
  const { config, setConfig, addLog } = useAppStore();

  const [formData, setFormData] = useState<Config>({
    notionToken: '',
    databaseId: '',
    clippingsFile: '',
    titleAlias: null,
    watchInterval: 300,
  });

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'success' | 'error' | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadConfig();
  }, []);

  useEffect(() => {
    if (config) {
      setFormData(config);
    }
  }, [config]);

  async function loadConfig() {
    try {
      const loaded = await window.electronAPI.loadConfig();
      if (loaded) {
        setConfig(loaded);
        addLog('配置已加载');
      }
    } catch (error: any) {
      addLog(`加载配置失败: ${error.message}`);
    }
  }

  async function handleSave() {
    if (!formData.notionToken || !formData.databaseId || !formData.clippingsFile) {
      addLog('请填写所有必填项');
      return;
    }

    setSaving(true);
    try {
      await window.electronAPI.saveConfig(formData);
      setConfig(formData);
      addLog('配置已保存');
    } catch (error: any) {
      addLog(`保存配置失败: ${error.message}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleSelectFile() {
    try {
      const filePath = await window.electronAPI.selectFile();
      if (filePath) {
        setFormData({ ...formData, clippingsFile: filePath });
      }
    } catch (error: any) {
      addLog(`选择文件失败: ${error.message}`);
    }
  }

  async function handleTestConnection() {
    if (!formData.notionToken || !formData.databaseId) {
      addLog('请先填写 Notion Token 和数据库 ID');
      return;
    }

    setTesting(true);
    setTestResult(null);

    try {
      const client = new NotionClient(formData.notionToken);
      const connected = await client.testConnection();

      if (connected) {
        const database = await client.getDatabase(formData.databaseId);
        setTestResult('success');
        addLog(`连接成功！数据库: ${database.title?.[0]?.plain_text || '未命名'}`);
      } else {
        setTestResult('error');
        addLog('连接失败：请检查 Token 是否正确');
      }
    } catch (error: any) {
      setTestResult('error');
      addLog(`连接失败: ${error.message}`);
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="h-full overflow-auto scrollbar-thin p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Notion 配置 */}
        <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Notion 配置
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Integration Token <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                value={formData.notionToken}
                onChange={(e) => setFormData({ ...formData, notionToken: e.target.value })}
                placeholder="secret_xxxxxxxxxxxxx"
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg
                         bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-primary-500 focus:border-transparent
                         placeholder-gray-400 dark:placeholder-gray-500"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                在 <a href="https://www.notion.so/my-integrations" target="_blank" className="text-primary-600 hover:underline">Notion Integrations</a> 创建
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                数据库 ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.databaseId}
                onChange={(e) => setFormData({ ...formData, databaseId: e.target.value })}
                placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg
                         bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-primary-500 focus:border-transparent
                         placeholder-gray-400 dark:placeholder-gray-500"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                从数据库 URL 中获取 (在问号前的32位字符)
              </p>
            </div>

            <button
              onClick={handleTestConnection}
              disabled={testing}
              className="w-full flex items-center justify-center gap-2 px-4 py-2
                       bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300
                       hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors
                       disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {testing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  测试连接中...
                </>
              ) : testResult === 'success' ? (
                <>
                  <CheckCircle className="w-4 h-4 text-green-600" />
                  连接成功
                </>
              ) : testResult === 'error' ? (
                <>
                  <XCircle className="w-4 h-4 text-red-600" />
                  连接失败
                </>
              ) : (
                <>
                  <TestTube className="w-4 h-4" />
                  测试连接
                </>
              )}
            </button>
          </div>
        </section>

        {/* Kindle 配置 */}
        <section className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Kindle 配置
          </h2>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                My Clippings.txt 路径 <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={formData.clippingsFile}
                  onChange={(e) => setFormData({ ...formData, clippingsFile: e.target.value })}
                  placeholder="选择 My Clippings.txt 文件"
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg
                           bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                           focus:ring-2 focus:ring-primary-500 focus:border-transparent
                           placeholder-gray-400 dark:placeholder-gray-500"
                />
                <button
                  onClick={handleSelectFile}
                  className="px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300
                           hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg transition-colors
                           flex items-center gap-2"
                >
                  <FolderOpen className="w-4 h-4" />
                  浏览
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                监听间隔（秒）
              </label>
              <input
                type="number"
                min="10"
                max="3600"
                value={formData.watchInterval}
                onChange={(e) => setFormData({ ...formData, watchInterval: parseInt(e.target.value) || 300 })}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg
                         bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Watch 模式下检查文件变化的时间间隔
              </p>
            </div>
          </div>
        </section>

        {/* 保存按钮 */}
        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full flex items-center justify-center gap-2 px-6 py-3
                   bg-primary-600 hover:bg-primary-700 text-white rounded-lg
                   transition-colors font-medium shadow-lg hover:shadow-xl
                   disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {saving ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              保存中...
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              保存配置
            </>
          )}
        </button>
      </div>
    </div>
  );
}
