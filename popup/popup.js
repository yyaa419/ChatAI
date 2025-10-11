// popup.js - 处理扩展弹窗的用户交互
class TeamsExtensionPopup {
    constructor() {
        
        this.chatData = null;
        
        // 使用本地配置文件中的Azure OpenAI配置
        console.log('🔧 检查 window.azureConfig:', window.azureConfig);
        this.azureConfig = window.azureConfig;
        
        if (!this.azureConfig) {
            console.error('❌ 未找到 azureConfig 配置！');
            console.error('❌ window 对象内容:', Object.keys(window));
        } else {
            console.log('✅ azureConfig 加载成功:', this.azureConfig);
        }
        
        console.log('🏗️ 开始初始化...');
        this.init();
    }

    init() {
        console.log('🔧 ===== init() 方法开始 =====');
        console.log('🔧 document.readyState:', document.readyState);
        console.log('🔧 document.body:', document.body);
        
        // 检查关键元素是否存在
        const testApiBtn = document.getElementById('testApiBtn');
        console.log('🔧 testApiBtn 元素:', testApiBtn);
        
        if (!testApiBtn) {
            console.error('❌ 未找到 testApiBtn 元素！');
            console.error('❌ DOM 可能未完全加载，延迟1秒重试...');
            setTimeout(() => {
                console.log('🔄 重新尝试初始化...');
                this.init();
            }, 1000);
            return;
        }
        
        console.log('✅ testApiBtn 元素找到，开始绑定事件...');
        
        // 绑定事件监听器
        // 添加点击事件调试
        testApiBtn.addEventListener('click', (event) => {
            console.log('🔧 ===== 测试API按钮被点击 =====');
            console.log('🔧 点击事件详情:', event);
            console.log('🔧 按钮当前状态:', { 
                disabled: testApiBtn.disabled, 
                text: testApiBtn.textContent,
                classList: testApiBtn.classList.toString()
            });
            
            // 防止重复点击
            if (testApiBtn.disabled) {
                console.log('⚠️ 按钮已禁用，忽略点击');
                return;
            }
            
            console.log('✅ 开始执行API测试...');
            this.testApiConnection();
        });
        
        console.log('✅ 事件监听器绑定成功');
        
        // 绑定其他按钮事件
        try {
            document.getElementById('scanChatBtn').addEventListener('click', () => this.scanChat());
            document.getElementById('exportBtn').addEventListener('click', () => this.exportData());
            // const saveJsonBtn = document.getElementById('saveJsonBtn');
            // if (saveJsonBtn) {
            //     saveJsonBtn.addEventListener('click', () => this.saveChatJson());
            // }
            document.getElementById('generateReplyBtn').addEventListener('click', () => this.startRoleSelection());
            document.getElementById('copyReplyBtn').addEventListener('click', () => this.copyReplyToClipboard());
            document.getElementById('clearReplyBtn').addEventListener('click', () => this.clearReply());
            document.getElementById('debugBtn').addEventListener('click', () => this.showDebugInfo());
            
            // 新增：查找引用消息按钮
            const findQuoteBtn = document.getElementById('findQuoteBtn');
            if (findQuoteBtn) {
                findQuoteBtn.addEventListener('click', () => this.findQuotedMessage());
            }
            
            // 新增：扫描所有聊天记录按钮
            const scanAllChatBtn = document.getElementById('scanAllChatBtn');
            if (scanAllChatBtn) {
                scanAllChatBtn.addEventListener('click', () => {
                    this.isFromAllChatScan = true; // 设置标志
                    this.scanChat();
                });
            }
            
            // 新增：基于引用消息生成回复意图按钮
            const generateReplyIntentBtn = document.getElementById('generateReplyIntentBtn');
            if (generateReplyIntentBtn) {
                generateReplyIntentBtn.addEventListener('click', () => this.generateReplyIntentFromQuote());
            }
            
            // 新增：智能过滤消息按钮
            const filterMessagesBtn = document.getElementById('filterMessagesBtn');
            if (filterMessagesBtn) {
                filterMessagesBtn.addEventListener('click', () => this.filterRelevantMessages());
            }
            
            // 新增：基于上下文生成回复按钮
            const generateContextualReplyBtn = document.getElementById('generateContextualReplyBtn');
            if (generateContextualReplyBtn) {
                generateContextualReplyBtn.addEventListener('click', () => this.generateContextualReply());
            }
            
            console.log('✅ 所有基础按钮事件绑定成功');
        } catch (error) {
            console.error('❌ 绑定其他按钮事件时出错:', error);
        }
        
        // 新增：角色和意图选择相关事件监听器
        document.getElementById('continueWithRoleBtn').addEventListener('click', () => this.analyzeIntent());
        document.getElementById('generateWithIntentBtn').addEventListener('click', () => this.generateReplyWithIntent());
        
        // ABC心理分析相关事件监听器
        const applyAbcBtn = document.getElementById('applyAbcInsightsBtn');
        const continueWithoutAbcBtn = document.getElementById('continueWithoutAbcBtn');
        if (applyAbcBtn) {
            applyAbcBtn.addEventListener('click', () => this.applyAbcInsights());
        }
        if (continueWithoutAbcBtn) {
            continueWithoutAbcBtn.addEventListener('click', () => this.skipAbcAnalysis());
        }
        
        // 角色选择点击事件（动态绑定）
        this.setupRoleSelection();
        
        // 检查当前标签页是否为Teams
        this.checkTeamsPage();

    // Removed: reasoning display global flag
        
    // Removed: Ctrl+R shortcut for reasoning display
        
        // 添加全局错误处理
        window.addEventListener('error', (event) => {
            console.error('🚨 全局错误捕获:', {
                message: event.message,
                filename: event.filename,
                lineno: event.lineno,
                colno: event.colno,
                error: event.error
            });
        });
        
        window.addEventListener('unhandledrejection', (event) => {
            console.error('🚨 未处理的Promise拒绝:', {
                reason: event.reason,
                promise: event.promise
            });
        });
        
        console.log('✅ Teams扩展弹窗初始化完成');
    }



    async testApiConnection() {
        // 防止并发调用
        if (this._testingApi) {
            console.log('⚠️ API测试正在进行中，忽略重复调用');
            return;
        }
        
        this._testingApi = true;
        
        // 检查配置
        if (!this.azureConfig) {
            this.showStatus('❌ 配置文件缺失，请检查config.local.js', 'error');
            this._testingApi = false;
            return;
        }
        
        // 检查配置完整性
        const requiredFields = ['apiKey', 'endpoint', 'deployment', 'apiVersion'];
        const missingFields = requiredFields.filter(field => !this.azureConfig[field] || this.azureConfig[field] === '你的API密钥');
        
        if (missingFields.length > 0) {
            this.showStatus(`❌ 配置不完整，请在config.local.js中设置: ${missingFields.join(', ')}`, 'error');
            this._testingApi = false;
            return;
        }
        
        const testBtn = document.getElementById('testApiBtn');
        const originalText = testBtn.textContent;
        
        try {
            testBtn.disabled = true;
            testBtn.textContent = '测试中...';
            this.showStatus('正在测试API连接...', 'info');

            // 简单的测试prompt，减少响应时间
            const testPrompt = "请简单回复'连接成功'以确认API工作正常。";
            
            const config = this.azureConfig;
            const url = `${config.endpoint}/openai/deployments/${config.deployment}/chat/completions?api-version=${config.apiVersion}`;

            const requestBody = {
                messages: [
                    {
                        role: 'user',
                        content: testPrompt
                    }
                ],
                max_completion_tokens: 50,
                temperature: 0
            };

            // 设置较短的超时时间
            const controller = new AbortController();
            const timeoutId = setTimeout(() => {
                controller.abort();
            }, 30000); // 30秒超时

            const startTime = Date.now();
            
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'api-key': config.apiKey
                },
                body: JSON.stringify(requestBody),
                signal: controller.signal
            });

            clearTimeout(timeoutId);
            const duration = Date.now() - startTime;

            if (!response.ok) {
                const rawErrorText = await response.text();
                let errorMessage = `API连接失败 (${response.status})`;
                if (response.status === 401) {
                    errorMessage = '❌ API密钥无效或已过期';
                } else if (response.status === 404) {
                    errorMessage = '❌ API端点或部署名称不正确';
                } else if (response.status === 429) {
                    errorMessage = '❌ API请求频率过高，请稍后重试';
                }
                throw new Error(errorMessage);
            }

            const data = await response.json();
            
            if (!data.choices || !data.choices[0] || !data.choices[0].message) {
                throw new Error('API响应格式异常');
            }

            const reply = data.choices[0].message.content.trim();
            
            this.showStatus(`✅ API连接成功! 响应时间: ${duration}ms`, 'success');
            console.log('✅ API测试成功:', reply);

        } catch (error) {
            console.error('❌ API测试失败:', error);
            
            if (error.name === 'AbortError') {
                this.showStatus('⏰ API连接测试超时', 'error');
            } else {
                this.showStatus(error.message || 'API连接测试失败', 'error');
            }
        } finally {
            testBtn.disabled = false;
            testBtn.textContent = originalText;
            this._testingApi = false;
        }
    }

    async checkTeamsPage() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            // 检查是否为 Teams 页面（支持两个域名）
            const isTeamsPage = tab.url.includes('teams.microsoft.com') || tab.url.includes('teams.live.com');
            
            if (!isTeamsPage) {
                this.showStatus('请在Microsoft Teams页面中使用此扩展', 'error');
                document.getElementById('generateReplyBtn').disabled = true;
                return;
            }
            
            // 启用生成回复按钮，因为现在会自动扫描
            document.getElementById('generateReplyBtn').disabled = false;
            this.showStatus('准备就绪 - 点击按钮开始智能回复生成', 'info');
        } catch (error) {
            console.error('Error checking page:', error);
            this.showStatus('检查页面时出错', 'error');
        }
    }

    async scanChat() {
        const scanBtn = document.getElementById('scanChatBtn');
        const exportBtn = document.getElementById('exportBtn');
        
        try {
            scanBtn.disabled = true;
            scanBtn.textContent = '🤖 智能扫描中...';
            this.showStatus('🤖 正在使用自动点击功能扫描聊天记录...', 'info');

            // 🤖 使用自动点击扫描功能
            const result = await this.performAutoClickScan({
                loadMoreMessages: true,
                maxScrollAttempts: 5
            });
            
            if (result.success) {
                this.chatData = result.data;
                this.updateUI(result.data);
                exportBtn.disabled = false;
                
                // 显示详细扫描结果
                const totalMessages = result.data.messages.length;
                const userMessages = result.data.messages.filter(msg => msg.isCurrentUser).length;
                this.showStatus(`✅ 智能扫描成功！共读取${totalMessages}条消息，您的消息${userMessages}条`, 'success');
                
                // 自动启动角色选择和意图分析流程
                setTimeout(() => {
                    this.startRoleSelection();
                }, 1000);
            } else {
                // 如果自动点击扫描失败，尝试普通扫描
                console.log('自动点击扫描失败，尝试普通扫描...');
                scanBtn.textContent = '🔄 尝试普通扫描...';
                this.showStatus('🔄 自动扫描失败，尝试普通扫描...', 'info');
                
                const fallbackResult = await this.performScan();
                if (fallbackResult.success) {
                    this.chatData = fallbackResult.data;
                    this.updateUI(fallbackResult.data);
                    exportBtn.disabled = false;
                    this.showStatus(`✅ 普通扫描成功！读取${fallbackResult.data.messages.length}条消息`, 'success');
                    
                    // 自动启动角色选择和意图分析流程
                    setTimeout(() => {
                        this.startRoleSelection();
                    }, 1000);
                } else {
                    throw new Error(fallbackResult.error || '扫描失败');
                }
            }

        } catch (error) {
            console.error('Scan error:', error);
            this.showStatus(this.getErrorMessage(error), 'error');
        } finally {
            scanBtn.disabled = false;
            scanBtn.textContent = '🤖 Smart Scan Chat';
        }
    }

    async performScan() {
        try {
            // 获取当前活动标签页
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            // 向content script发送消息请求扫描聊天
            const response = await chrome.tabs.sendMessage(tab.id, {
                action: 'scanChat'
            });

            return response || { success: false, error: '无响应' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // 🤖 新增：自动点击扫描功能
    async performAutoClickScan(options = {}) {
        try {
            // 获取当前活动标签页
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            // 向content script发送自动点击扫描消息
            const response = await chrome.tabs.sendMessage(tab.id, {
                action: 'autoClickAndScan',
                options: options
            });

            return response || { success: false, error: '无响应' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // 🤖 新增：滚动加载更多消息
    async performScrollToLoadMore(options = {}) {
        try {
            // 获取当前活动标签页
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            // 向content script发送滚动加载消息
            const response = await chrome.tabs.sendMessage(tab.id, {
                action: 'scrollToLoadMore',
                options: options
            });

            return response || { success: false, error: '无响应' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    getErrorMessage(error) {
        let errorMessage = '扫描失败: ';
        if (error.message) {
            errorMessage += error.message;
        } else if (error.toString) {
            errorMessage += error.toString();
        } else {
            errorMessage += '未知错误';
        }
        
        // 如果是通信错误，给出更具体的提示
        if (error.message && error.message.includes('Could not establish connection')) {
            errorMessage = '无法连接到页面脚本，请刷新Teams页面后重试';
        } else if (error.message && error.message.includes('No tab with id')) {
            errorMessage = '找不到目标页面，请确保在Teams页面中使用，刷新重试';
        } else if (error.message && error.message.includes('The extensions API is not available')) {
            errorMessage = '扩展API不可用，请重新加载扩展或刷新重试';
        } else {
            // 对于其他类型的扫描失败，也添加刷新重试提示
            errorMessage += '，请刷新重试';
        }
        
        return errorMessage;
    }

    updateUI(data) {
        const countElement = document.getElementById('chatCount');
        const messageCountElement = document.getElementById('messageCount');
        const generateReplyBtn = document.getElementById('generateReplyBtn');
        const currentUserInfo = document.getElementById('currentUserInfo');
        const currentUserName = document.getElementById('currentUserName');
        
        if (data && data.messages) {
            messageCountElement.textContent = data.messages.length;
            countElement.style.display = 'block';
            
            // 显示当前用户信息
            if (data.currentUser && data.currentUser.name) {
                const fullName = this.formatUserName(data.currentUser.name);
                
                // 消息计数下方显示完整名称
                currentUserName.textContent = fullName;
                currentUserInfo.style.display = 'block';
            } else {
                // 隐藏用户信息
                currentUserInfo.style.display = 'none';
            }
            
            // 显示参与者信息
            this.updateParticipantsUI(data.participants);
            
            // 启用生成回复策略按钮（Azure OpenAI始终可用）
            generateReplyBtn.disabled = false;
            
            // 新流程：如果是从scanAllChatBtn触发的扫描，显示过滤按钮
            if (this.isFromAllChatScan) {
                const filterBtn = document.getElementById('filterMessagesBtn');
                if (filterBtn) {
                    filterBtn.style.display = 'block';
                    filterBtn.disabled = false;
                }
                this.scannedChatData = data; // 保存数据供过滤使用
                this.isFromAllChatScan = false; // 重置标志
            }
        }
    }
    
    updateParticipantsUI(participants) {
        const participantsInfo = document.getElementById('participantsInfo');
        const participantCount = document.getElementById('participantCount');
        const participantsList = document.getElementById('participantsList');
        
        if (!participants || participants.length === 0) {
            participantsInfo.style.display = 'none';
            return;
        }
        
        // 更新参与者数量
        participantCount.textContent = participants.length;
        
        // 生成参与者列表HTML
        const participantItems = participants.map(p => {
            const displayName = this.formatUserName(p.name);
            const cssClass = p.isCurrentUser ? 'participant-item current-user' : 'participant-item';
            const title = `${p.name} - ${p.messageCount}条消息`;
            return `<span class="${cssClass}" title="${title}">${displayName} (${p.messageCount})</span>`;
        });
        
        participantsList.innerHTML = participantItems.join('');
        participantsInfo.style.display = 'block';
        
        console.log('👥 参与者UI更新完成:', participants.length, '位参与者');
    }
    
    formatUserName(userName) {
        if (!userName) return '未知用户';
        
        // 如果是邮箱，提取邮箱前缀
        if (userName.includes('@')) {
            return userName.split('@')[0];
        }
        
        return userName;
    }
    
    setupRoleSelection() {
        // 为角色选项添加点击事件监听器
        const roleOptions = document.querySelectorAll('.role-option');
        roleOptions.forEach(option => {
            option.addEventListener('click', () => this.selectRole(option.dataset.role));
        });
        
        // 为自定义意图选项添加点击事件监听器
        document.getElementById('customIntentOption').addEventListener('click', () => this.selectCustomIntent());
        
        // 为自定义意图输入框添加事件监听器
        document.getElementById('customIntentInput').addEventListener('input', () => this.validateCustomIntent());
        document.getElementById('customContextInput').addEventListener('input', () => this.validateCustomIntent());
    }

    async startRoleSelection() {
        const generateBtn = document.getElementById('generateReplyBtn');
        const roleSelectionDiv = document.getElementById('roleSelection');

        try {
            generateBtn.disabled = true;
            generateBtn.textContent = '智能扫描中...';
            this.showStatus('🤖 正在使用自动点击功能扫描聊天记录...', 'info');

            // 🤖 使用自动点击扫描功能
            const scanResult = await this.performAutoClickScan({
                loadMoreMessages: true,
                maxScrollAttempts: 3
            });
            
            // 检查是否成功获取到聊天数据
            if (!scanResult.success) {
                // 如果自动点击扫描失败，尝试普通扫描
                console.log('自动点击扫描失败，尝试普通扫描...');
                this.showStatus('🔄 自动扫描失败，尝试普通扫描...', 'info');
                const fallbackResult = await this.performScan();
                
                if (!fallbackResult.success) {
                    this.showStatus('扫描失败: ' + (fallbackResult.error || '未知错误'), 'error');
                    return;
                }
                scanResult.data = fallbackResult.data;
            }
            
            this.chatData = scanResult.data;
            this.updateUI(scanResult.data);
            
            if (!this.chatData || !this.chatData.messages || this.chatData.messages.length === 0) {
                this.showStatus('未找到聊天记录，请确保在Teams聊天页面中使用', 'error');
                return;
            }

            // 显示扫描结果统计
            const totalMessages = this.chatData.messages.length;
            const userMessages = this.chatData.messages.filter(msg => msg.isCurrentUser).length;
            this.showStatus(`✅ 智能扫描完成！共${totalMessages}条消息，您的消息${userMessages}条`, 'success');

            // 检查是否启用专业模式（ABC心理分析）
            const professionalModeCheckbox = document.getElementById('professionalModeCheckbox');
            const isProfessionalMode = professionalModeCheckbox && professionalModeCheckbox.checked;
            
            if (isProfessionalMode) {
                // 启动ABC心理分析（专业模式）
                generateBtn.textContent = '🧠 心理分析中...';
                this.showStatus('🧠 正在进行ABC心理分析，深度理解对话情绪动态...', 'info');
                
                // 显示ABC分析界面
                await this.startAbcAnalysis();
            } else {
                // 直接进入角色选择（普通模式）
                generateBtn.textContent = '🎯 角色分析中...';
                this.showStatus('🎯 进入角色选择模式...', 'info');
                
                // 直接显示角色选择
                this.showRoleSelection();
            }
            
        } catch (error) {
            console.error('Error starting role selection:', error);
            this.showStatus('启动角色选择失败: ' + error.message, 'error');
        } finally {
            generateBtn.disabled = false;
            generateBtn.textContent = '🤖 智能分析并生成回复';
        }
    }

    async startAbcAnalysis() {
        const abcDiv = document.getElementById('abcAnalysis');
        const roleSelectionDiv = document.getElementById('roleSelection');
        
        // 显示ABC分析界面，隐藏其他界面
        abcDiv.style.display = 'block';
        roleSelectionDiv.style.display = 'none';
        document.getElementById('intentSelection').style.display = 'none';
        document.getElementById('replyStrategy').style.display = 'none';
        
        // 滚动到ABC分析区域
        setTimeout(() => {
            abcDiv.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'nearest' 
            });
        }, 100);
        
        try {
            // 执行ABC心理分析
            const abcAnalysis = await this.performAbcAnalysis();
            
            // 更新UI显示分析结果
            this.displayAbcAnalysis(abcAnalysis);
            
            // 启用应用按钮
            document.getElementById('applyAbcInsightsBtn').disabled = false;
            
            this.showStatus('🧠 ABC心理分析完成！请查看分析结果并选择下一步', 'success');
            
        } catch (error) {
            console.error('ABC analysis failed:', error);
            this.showStatus('心理分析失败: ' + error.message, 'error');
            // 分析失败时自动跳转到角色选择
            this.skipAbcAnalysis();
        }
    }

    async performAbcAnalysis() {
        // 准备聊天记录文本
        const chatText = this.prepareChatForAI();
        
        // 构建ABC分析的提示
        const abcPrompt = this.buildAbcAnalysisPrompt(chatText);
        
        // 显示正在使用的prompt（可选）
        this.showPromptPreview(abcPrompt, '正在使用ABC心理模型分析对话：');
        
        try {
            const response = await this.callAzureOpenAI(abcPrompt);
            return this.parseAbcAnalysis(response);
        } catch (error) {
            console.error('ABC analysis API call failed:', error);
            throw error;
        }
    }

    buildAbcAnalysisPrompt(chatText) {
        const currentUser = this.chatData.currentUser;
        const participantCount = this.chatData.participants ? this.chatData.participants.length : 0;
        
        let userContext = '';
        if (currentUser && currentUser.name) {
            userContext = `\n当前用户：${currentUser.name}（聊天记录中标记为"(我)"的消息）`;
        }
        
        return `你是专业的心理分析师，请使用ABC心理模型深度分析以下Teams对话。

【ABC心理模型框架】
- A (Activating Event): 激发事件 - 识别对话中的关键触发事件
- B (Belief): 信念系统 - 分析各参与者的认知模式和期待
- C (Consequence): 情绪结果 - 预测可能的情绪反应和行为后果

【分析对象】${userContext}
参与者总数：${participantCount}人

【对话内容】
${chatText}

【分析要求】
请进行深度ABC心理分析，返回JSON格式：

{
  "analysis": {
    "activating_events": [
      {
        "event": "具体的触发事件描述",
        "participants_involved": ["涉及的参与者"],
        "emotional_intensity": "高/中/低",
        "potential_conflict": true/false
      }
    ],
    "belief_systems": [
      {
        "participant": "参与者姓名",
        "beliefs": ["认知模式1", "认知模式2"],
        "expectations": "该参与者的期待",
        "cognitive_biases": ["可能的认知偏差"]
      }
    ],
    "emotional_consequences": [
      {
        "participant": "参与者姓名",
        "current_emotions": ["当前情绪状态"],
        "predicted_reactions": ["可能的情绪反应"],
        "communication_risks": ["沟通风险点"]
      }
    ]
  },
  "insights": {
    "key_tensions": ["主要的紧张点"],
    "emotional_triggers": ["情绪触发因素"],
    "communication_opportunities": ["沟通改善机会"],
    "recommended_approach": "建议的沟通策略"
  }
}

【分析原则】
- 基于实际对话内容，不做过度推测
- 关注情绪模式和认知偏差
- 识别潜在的沟通障碍和机会
- 为用户提供具体可行的心理洞察`;
    }

    parseAbcAnalysis(response) {
        try {
            // 移除可能的markdown标记
            let cleanResponse = response.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            
            // 提取第一个有效JSON对象
            const firstBrace = cleanResponse.indexOf('{');
            if (firstBrace !== -1) {
                let braceCount = 0;
                let end = -1;
                for (let i = firstBrace; i < cleanResponse.length; i++) {
                    if (cleanResponse[i] === '{') braceCount++;
                    if (cleanResponse[i] === '}') braceCount--;
                    if (braceCount === 0) {
                        end = i + 1;
                        break;
                    }
                }
                if (end !== -1) {
                    cleanResponse = cleanResponse.slice(firstBrace, end);
                }
            }

            const parsed = JSON.parse(cleanResponse);
            
            if (parsed.analysis && parsed.insights) {
                return parsed;
            }
            
            throw new Error('Invalid ABC analysis format');
            
        } catch (error) {
            console.error('Failed to parse ABC analysis:', error);
            
            // 返回默认的分析结构
            return {
                analysis: {
                    activating_events: [
                        {
                            event: "对话中存在需要回应的关键信息",
                            participants_involved: ["多位参与者"],
                            emotional_intensity: "中",
                            potential_conflict: false
                        }
                    ],
                    belief_systems: [
                        {
                            participant: "用户",
                            beliefs: ["需要积极回应", "保持专业沟通"],
                            expectations: "提供有价值的回复",
                            cognitive_biases: ["无明显偏差"]
                        }
                    ],
                    emotional_consequences: [
                        {
                            participant: "用户",
                            current_emotions: ["关注", "准备回应"],
                            predicted_reactions: ["积极回应"],
                            communication_risks: ["无明显风险"]
                        }
                    ]
                },
                insights: {
                    key_tensions: ["无明显紧张"],
                    emotional_triggers: ["信息需求"],
                    communication_opportunities: ["提供有价值回复"],
                    recommended_approach: "积极、专业的回应"
                }
            };
        }
    }

    displayAbcAnalysis(abcData) {
        // 显示激发事件 (A)
        const eventsContent = document.getElementById('abcEventsContent');
        const events = abcData.analysis.activating_events || [];
        let eventsHtml = '';
        events.forEach(event => {
            const riskColor = event.potential_conflict ? '#ef4444' : '#10b981';
            eventsHtml += `
                <div style="margin-bottom: 8px; padding: 8px; background: #f9fafb; border-radius: 6px;">
                    <strong>${event.event}</strong><br>
                    <small style="color: #6b7280;">
                        涉及: ${Array.isArray(event.participants_involved) ? event.participants_involved.join(', ') : '多位参与者'} | 
                        强度: ${event.emotional_intensity} | 
                        <span style="color: ${riskColor};">
                            ${event.potential_conflict ? '⚠️ 存在冲突风险' : '✅ 氛围良好'}
                        </span>
                    </small>
                </div>
            `;
        });
        eventsContent.innerHTML = eventsHtml || '未识别到明显的触发事件';

        // 显示信念系统 (B)
        const beliefsContent = document.getElementById('abcBeliefsContent');
        const beliefs = abcData.analysis.belief_systems || [];
        let beliefsHtml = '';
        beliefs.forEach(belief => {
            beliefsHtml += `
                <div style="margin-bottom: 8px; padding: 8px; background: #fef3c7; border-radius: 6px;">
                    <strong>${belief.participant}:</strong><br>
                    <small style="color: #92400e;">
                        认知: ${Array.isArray(belief.beliefs) ? belief.beliefs.join(', ') : '专业导向'}<br>
                        期待: ${belief.expectations || '积极配合'}
                        ${belief.cognitive_biases && belief.cognitive_biases.length > 0 ? 
                            `<br>偏差: ${belief.cognitive_biases.join(', ')}` : ''}
                    </small>
                </div>
            `;
        });
        beliefsContent.innerHTML = beliefsHtml || '认知分析中...';

        // 显示情绪结果 (C)
        const consequencesContent = document.getElementById('abcConsequencesContent');
        const consequences = abcData.analysis.emotional_consequences || [];
        let consequencesHtml = '';
        consequences.forEach(consequence => {
            consequencesHtml += `
                <div style="margin-bottom: 8px; padding: 8px; background: #dcfce7; border-radius: 6px;">
                    <strong>${consequence.participant}:</strong><br>
                    <small style="color: #166534;">
                        当前: ${Array.isArray(consequence.current_emotions) ? consequence.current_emotions.join(', ') : '关注状态'}<br>
                        预测: ${Array.isArray(consequence.predicted_reactions) ? consequence.predicted_reactions.join(', ') : '积极回应'}
                        ${consequence.communication_risks && consequence.communication_risks.length > 0 ? 
                            `<br>⚠️ 风险: ${consequence.communication_risks.join(', ')}` : ''}
                    </small>
                </div>
            `;
        });
        consequencesContent.innerHTML = consequencesHtml || '情绪分析中...';
        
        // 保存分析结果用于后续应用
        this.abcAnalysisData = abcData;
    }

    applyAbcInsights() {
        // 应用ABC洞察，进入角色选择阶段
        this.showStatus('💡 应用ABC心理洞察，进入角色选择...', 'info');
        this.showRoleSelection();
    }

    skipAbcAnalysis() {
        // 跳过ABC分析，直接进入角色选择
        this.showStatus('⏭️ 跳过心理分析，进入角色选择...', 'info');
        this.showRoleSelection();
    }

    showRoleSelection() {
        const abcDiv = document.getElementById('abcAnalysis');
        const roleSelectionDiv = document.getElementById('roleSelection');
        
        // 隐藏ABC分析，显示角色选择
        abcDiv.style.display = 'none';
        roleSelectionDiv.style.display = 'block';
        
        // 隐藏其他界面
        document.getElementById('intentSelection').style.display = 'none';
        document.getElementById('replyStrategy').style.display = 'none';
        
        // 滚动到角色选择区域
        setTimeout(() => {
            roleSelectionDiv.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'nearest' 
            });
        }, 100);
        
        this.showStatus('请选择您在此对话中的角色', 'info');
    }

    selectRole(roleType) {
        // 更新选中状态
        const allRoleOptions = document.querySelectorAll('.role-option');
        allRoleOptions.forEach(option => {
            if (option.dataset.role === roleType) {
                option.classList.add('selected');
            } else {
                option.classList.remove('selected');
            }
        });
        
        // 保存选中的角色
        this.selectedRole = roleType;
        
        // 启用继续按钮
        document.getElementById('continueWithRoleBtn').disabled = false;
        
        this.showStatus(`已选择角色：${this.getRoleDisplayName(roleType)}`, 'success');
    }

    getRoleDisplayName(roleType) {
        const roleNames = {
            'manager': '项目管理者/Leader',
            'executor': '执行人员/团队成员',
            'peer': '同级同事',
            'expert': '专业顾问/专家'
        };
        return roleNames[roleType] || roleType;
    }

    async analyzeIntent() {
        if (!this.selectedRole) {
            this.showStatus('请先选择您的角色', 'error');
            return;
        }

        const continueBtn = document.getElementById('continueWithRoleBtn');
        const intentSelectionDiv = document.getElementById('intentSelection');
        const roleSelectionDiv = document.getElementById('roleSelection');

        try {
            continueBtn.disabled = true;
            continueBtn.textContent = '分析意图...';
            this.showStatus('正在分析聊天记录，识别可能的回复意图...', 'info');

            // 分析用户意图（现在考虑角色）
            const intents = await this.analyzeUserIntents();
            
            // 显示意图选择界面
            this.displayIntentOptions(intents);
            intentSelectionDiv.style.display = 'block';
            
            // 隐藏角色选择和回复策略区域
            roleSelectionDiv.style.display = 'none';
            document.getElementById('replyStrategy').style.display = 'none';
            
            // 滚动到意图选择区域
            setTimeout(() => {
                intentSelectionDiv.scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'nearest' 
                });
            }, 100);
            
            this.showStatus('意图分析完成！请选择最符合的回复意图', 'success');
        } catch (error) {
            console.error('Error analyzing intent:', error);
            this.showStatus('意图分析失败: ' + error.message, 'error');
        } finally {
            continueBtn.disabled = false;
            continueBtn.textContent = '确认角色并继续分析';
        }
    }

    async analyzeUserIntents() {
        // 准备聊天记录文本用于意图分析
        const chatText = this.prepareChatForAI();
        
        // 构建意图分析的提示
        const intentPrompt = this.buildIntentAnalysisPrompt(chatText);
        
        // 显示正在使用的prompt
        this.showPromptPreview(intentPrompt, '正在使用以下指令分析您的回复意图：');
        
        try {
            const response = await this.callAzureOpenAI(intentPrompt);
            
            // 解析AI返回的意图分析结果
            return this.parseIntentAnalysis(response);
        } catch (error) {
            console.error('Intent analysis failed:', error);
            // 如果AI分析失败，返回默认意图选项
            return this.getDefaultIntents();
        }
    }

    buildIntentAnalysisPrompt(chatText) {
        const roleContext = this.getRoleContext(this.selectedRole);
        const currentUser = this.chatData.currentUser;
        
        // 检查是否启用专业模式
        const professionalModeCheckbox = document.getElementById('professionalModeCheckbox');
        const isProfessionalMode = professionalModeCheckbox && professionalModeCheckbox.checked;
        
        // 构建ABC心理洞察部分（仅在专业模式下）
        let abcInsights = '';
        if (isProfessionalMode && this.abcAnalysisData && this.abcAnalysisData.insights) {
            const insights = this.abcAnalysisData.insights;
            abcInsights = `

🧠 【ABC心理分析洞察】
- 关键紧张点: ${Array.isArray(insights.key_tensions) ? insights.key_tensions.join(', ') : '无明显紧张'}
- 情绪触发因素: ${Array.isArray(insights.emotional_triggers) ? insights.emotional_triggers.join(', ') : '信息交流'}
- 沟通机会: ${Array.isArray(insights.communication_opportunities) ? insights.communication_opportunities.join(', ') : '积极回应'}
- 建议策略: ${insights.recommended_approach || '专业友好的回应'}

💡 请在生成回复意图时特别关注以上心理动态分析。`;
        }
        
        // 根据专业模式调整分析要求
        const analysisRequirements = isProfessionalMode ? 
        `【深度分析要求】
请从我的视角进行多维度分析：
1. 其他人在对话中的核心问题和期待？
2. 我需要回应的关键信息点
3. 我历史发言的语气和风格特点
4. 当前对话的情绪氛围和心理状态
5. 我当前最适合的回复方向（考虑心理因素）` :
        `【分析要求】
请从我的视角分析：
1. 其他人在对话中的核心问题和期待？
2. 我需要回应的关键信息点
3. 我历史发言的语气和风格特点
4. 我当前最适合的回复方向`;

        const jsonStructure = isProfessionalMode ?
        `{
  "intents": [
    {
      "title": "简洁的回复意图",
      "description": "我要如何回应（第一人称描述）",
      "scenario": "我在什么情况下选择这种回复",
      "psychological_consideration": "此回复的心理学考量（基于ABC分析）"
    }
  ]
}` :
        `{
  "intents": [
    {
      "title": "简洁的回复意图",
      "description": "我要如何回应（第一人称描述）",
      "scenario": "我在什么情况下选择这种回复"
    }
  ]
}`;

        const principleText = isProfessionalMode ?
        `【重要原则】
- 所有意图都是我的回复选择
- 考虑我的角色身份特点
- 意图要实用且符合当前对话语境
- 结合ABC心理分析洞察，关注情绪和认知层面
- 避免可能加剧紧张或误解的回复方向` :
        `【重要原则】
- 所有意图都是我的回复选择
- 考虑我的角色身份特点
- 意图要实用且符合当前对话语境
- 关注对话氛围和沟通效果`;
       
        return `你是一个专业的聊天回复助手${isProfessionalMode ? '，具备心理学洞察能力' : ''}。请分析以下Teams聊天记录，站在我的角度识别最优回复意图。

聊天记录分析：
${chatText}

${analysisRequirements}

我的沟通风格：${roleContext.style}${abcInsights}，返回3-4个我的回复意图选项，JSON格式：
${jsonStructure}

${principleText}`;
    }

    getRoleContext(roleType) {
        const roleContexts = {
            'manager': {
                name: '项目管理者/Leader',
                responsibility: '负责战略决策、团队协调、资源配置与目标达成',
                style: '权威而亲和、战略思维、激励型领导风格'
            },
            'executor': {
                name: '执行人员/团队成员',
                responsibility: '负责专业执行、进展汇报、协作配合与持续改进',
                style: '积极主动、责任担当、建设性沟通风格'
            },
            'peer': {
                name: '同级同事',
                responsibility: '平等协作、信息共享、互助支持与共同成长',
                style: '协作共赢、平等尊重、建设性协商风格'
            },
            'expert': {
                name: '专业顾问/专家',
                responsibility: '提供专业建议、技术指导、风险评估与解决方案',
                style: '专业权威、深入浅出、解决方案导向风格'
            }
        };
        return roleContexts[roleType] || roleContexts['peer'];
    }

    parseIntentAnalysis(response) {
        try {
            // 移除Markdown代码块标记
            let cleanResponse = response.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

            // 提取第一个有效JSON对象（防止后面有多余内容）
            const firstBrace = cleanResponse.indexOf('{');
            if (firstBrace !== -1) {
                let braceCount = 0;
                let end = -1;
                for (let i = firstBrace; i < cleanResponse.length; i++) {
                    if (cleanResponse[i] === '{') braceCount++;
                    if (cleanResponse[i] === '}') braceCount--;
                    if (braceCount === 0) {
                        end = i + 1;
                        break;
                    }
                }
                if (end !== -1) {
                    cleanResponse = cleanResponse.slice(firstBrace, end);
                }
            }

            const parsed = JSON.parse(cleanResponse);

            if (parsed.intents && Array.isArray(parsed.intents)) {
                return parsed.intents;
            }
        } catch (error) {
            console.error('Failed to parse intent analysis:', error);
        }

        // 解析失败时返回默认意图
        return this.getDefaultIntents();
    }

    getDefaultIntents() {
        return [
            {
                title: "提供信息回复",
                description: "回答问题或提供相关信息",
                scenario: "当有人询问具体信息时"
            },
            {
                title: "确认或同意",
                description: "表达同意、确认或支持",
                scenario: "对建议或安排表示认同"
            },
            {
                title: "提出建议",
                description: "给出建议或解决方案",
                scenario: "针对讨论的问题提供想法"
            },
            {
                title: "安排协调",
                description: "安排会议、时间或协调工作",
                scenario: "需要组织或协调相关事务"
            }
        ];
    }

    displayIntentOptions(intents) {
        const intentOptionsDiv = document.getElementById('intentOptions');
        intentOptionsDiv.innerHTML = '';
        
        intents.forEach((intent, index) => {
            const optionDiv = document.createElement('div');
            optionDiv.className = 'intent-option';
            optionDiv.dataset.intentIndex = index;
            
            // 构建心理学考量部分（如果存在）
            let psychologicalSection = '';
            if (intent.psychological_consideration) {
                psychologicalSection = `
                    <div class="intent-psychology" style="margin-top: 4px; padding: 4px 8px; background: #ede9fe; border-radius: 4px; font-size: 11px; color: #5b21b6;">
                        🧠 心理考量: ${intent.psychological_consideration}
                    </div>
                `;
            }
            
            optionDiv.innerHTML = `
                <div class="intent-title">${intent.title}</div>
                <div class="intent-description">${intent.description}</div>
                <div class="intent-scenario" style="margin-top: 4px; padding: 4px 8px; background: #f8f9fa; border-radius: 4px; font-size: 11px; color: #495057;">
                    📋 场景: ${intent.scenario || '通用场景'}
                </div>
                <div class="intent-tone" style="margin-top: 2px; padding: 4px 8px; background: #e3f2fd; border-radius: 4px; font-size: 11px; color: #1565c0;">
                    🎭 语气: ${intent.tone || '自然'}
                </div>
                <div class="intent-objective" style="margin-top: 2px; padding: 4px 8px; background: #e8f5e8; border-radius: 4px; font-size: 11px; color: #2e7d32;">
                    🎯 目标: ${intent.objective || '有效沟通'}
                </div>
                ${psychologicalSection}
            `;
            
            optionDiv.addEventListener('click', () => this.selectIntent(index, intents));
            intentOptionsDiv.appendChild(optionDiv);
        });
        
        // 重置自定义意图表单
        this.resetCustomIntentForm();
    }

    selectIntent(selectedIndex, intents) {
        // 更新选中状态
        const allOptions = document.querySelectorAll('.intent-option:not(.custom)');
        allOptions.forEach((option, index) => {
            if (index === selectedIndex) {
                option.classList.add('selected');
            } else {
                option.classList.remove('selected');
            }
        });
        
        // 取消自定义意图选择
        document.getElementById('customIntentOption').classList.remove('selected');
        document.getElementById('customIntentForm').style.display = 'none';
        
        // 保存选中的意图
        this.selectedIntent = intents[selectedIndex];
        this.isCustomIntent = false;
        
        // 启用生成按钮
        document.getElementById('generateWithIntentBtn').disabled = false;
    }

    selectCustomIntent() {
        // 更新选中状态
        const allOptions = document.querySelectorAll('.intent-option:not(.custom)');
        allOptions.forEach(option => option.classList.remove('selected'));
        
        // 选中自定义意图选项
        const customOption = document.getElementById('customIntentOption');
        customOption.classList.add('selected');
        
        // 显示自定义意图表单
        const customForm = document.getElementById('customIntentForm');
        customForm.style.display = 'block';
        
        // 聚焦到输入框
        setTimeout(() => {
            document.getElementById('customIntentInput').focus();
        }, 100);
        
        this.isCustomIntent = true;
        this.validateCustomIntent();
    }

    validateCustomIntent() {
        if (!this.isCustomIntent) return;
        
        const intentInput = document.getElementById('customIntentInput').value.trim();
        const generateBtn = document.getElementById('generateWithIntentBtn');
        
        if (intentInput.length > 0) {
            // 创建自定义意图对象
            const contextInput = document.getElementById('customContextInput').value.trim();
            this.selectedIntent = {
                title: '自定义意图',
                description: intentInput,
                scenario: '用户自定义场景',
                customContext: contextInput
            };
            generateBtn.disabled = false;
        } else {
            this.selectedIntent = null;
            generateBtn.disabled = true;
        }
    }

    resetCustomIntentForm() {
        document.getElementById('customIntentForm').style.display = 'none';
        document.getElementById('customIntentOption').classList.remove('selected');
        document.getElementById('customIntentInput').value = '';
        document.getElementById('customContextInput').value = '';
        this.isCustomIntent = false;
    }

    async generateReplyWithIntent() {
        if (!this.selectedIntent) {
            this.showStatus('请先选择一个回复意图', 'error');
            return;
        }
        
        const generateBtn = document.getElementById('generateWithIntentBtn');
        const replyStrategyDiv = document.getElementById('replyStrategy');
        const replyContent = document.getElementById('replyContent');
        const intentSelectionDiv = document.getElementById('intentSelection');

        try {
            generateBtn.disabled = true;
            generateBtn.textContent = '生成中...';
            this.showStatus('正在根据选定意图生成精准回复...', 'info');

            // 准备聊天记录文本
            const chatText = this.prepareChatForAI();
            
            // 构建prompt
            const prompt = this.buildIntentBasedPrompt(chatText, this.selectedIntent);
            
            // 显示正在使用的prompt
            this.showPromptPreview(prompt, '正在使用以下指令为您生成回复：');
            
            // 根据选定意图生成回复
            const strategy = await this.callAzureOpenAI(prompt);
            
            // 显示结果
            replyContent.textContent = strategy;
            replyStrategyDiv.style.display = 'block';
            
            // 隐藏意图选择界面
            intentSelectionDiv.style.display = 'none';
            
            // 滚动到回复区域
            setTimeout(() => {
                replyStrategyDiv.scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'nearest' 
                });
            }, 100);
            
            this.showStatus('精准回复建议生成成功！请查看下方分析结果', 'success');
        } catch (error) {
            console.error('Error generating intent-based reply:', error);
            this.showStatus('生成回复建议失败: ' + error.message, 'error');
        } finally {
            generateBtn.disabled = false;
            generateBtn.textContent = '根据选定意图生成回复';
        }
    }

    buildIntentBasedPrompt(chatText, intent) {
        const roleContext = this.getRoleContext(this.selectedRole);
        const currentUser = this.chatData.currentUser;
        
        let userContext = '';
        if (currentUser && currentUser.name) {
            userContext = `\n当前用户：${currentUser.name}（聊天记录中标记为"(我)"的消息是用户的历史发言）`;
        }
        
        let intentSection = `
选定的回复意图：
- 标题：${intent.title}
- 描述：${intent.description}
- 使用场景：${intent.scenario || '通用场景'}
- 推荐语气：${intent.tone || '自然友好'}
- 预期目标：${intent.objective || '有效沟通'}`;

        // 如果是自定义意图，添加额外的背景信息
        if (this.isCustomIntent && intent.customContext) {
            intentSection += `
- 补充背景：${intent.customContext}`;
        }

        // 构建ABC心理分析背景信息（仅在专业模式下使用）
        let contextualGuidance = '';
        
        // 检查是否启用专业模式
        const professionalModeCheckbox = document.getElementById('professionalModeCheckbox');
        const isProfessionalMode = professionalModeCheckbox && professionalModeCheckbox.checked;
        
        if (isProfessionalMode && this.abcAnalysisData && this.abcAnalysisData.insights) {
            const insights = this.abcAnalysisData.insights;
            
            contextualGuidance = `
【对话背景分析】`;

            // 添加关键事件和话题
            if (Array.isArray(insights.activating_events) && insights.activating_events.length > 0) {
                contextualGuidance += `
核心议题：${insights.activating_events.join('、')}`;
            }

            // 添加认知模式理解
            if (Array.isArray(insights.belief_patterns) && insights.belief_patterns.length > 0) {
                contextualGuidance += `
沟通预期：${insights.belief_patterns.join('、')}`;
            }

            // 添加需要关注的情绪反应
            if (Array.isArray(insights.emotional_consequences) && insights.emotional_consequences.length > 0) {
                contextualGuidance += `
当前氛围：${insights.emotional_consequences.join('、')}`;
            }

            // 添加需要注意的敏感点
            if (Array.isArray(insights.key_tensions) && insights.key_tensions.length > 0) {
                contextualGuidance += `
需要注意：${insights.key_tensions.join('、')}`;
            }

            // 添加沟通机会点
            if (Array.isArray(insights.communication_opportunities) && insights.communication_opportunities.length > 0) {
                contextualGuidance += `
沟通要点：${insights.communication_opportunities.join('、')}`;
            }

            // 添加建议的沟通方式
            if (insights.recommended_approach) {
                contextualGuidance += `
建议方式：${insights.recommended_approach}`;
            }
        }
        
        return `你是专业的回复生成助手。请基于以下信息，为我（主用户）生成回复建议。

【我的角色信息】
角色：${roleContext.name}
职责：${roleContext.responsibility}
沟通风格：${roleContext.style}${userContext ? `\n【主用户身份】${userContext.replace('\n当前用户：', '')}` : ''}

【对话记录】
${chatText}
${intentSection}${contextualGuidance}

【生成要求】
请基于以下选定的回复意图为我生成2-3个回复选项：

✅ 回复意图指导：
- 场景应用：${intent.scenario || '根据当前对话情况'}
- 语气要求：${intent.tone || '自然友好'}
- 预期效果：${intent.objective || '促进有效沟通'}
- 核心意图：${intent.description}

✅ 回复内容特点：
- 站在我的立场回应其他人
- 体现我作为${roleContext.name}的身份
- 直接回应对话中的核心问题
- 严格按照"${intent.tone || '自然友好'}"的语气风格
- 考虑当前对话氛围和沟通背景
- 确保回复能达到"${intent.objective || '有效沟通'}"的目标

✅ 回复格式：
- 用【选项1】【选项2】【选项3】标记
- 每个选项体现不同的具体表达方式
- 但都要符合选定意图的语气和目标要求
- 长度适中，不要过于冗长

✅ 语言风格：
- 简洁直接，避免套话
- 专业但不失亲和力
- 符合日常工作沟通习惯
- 针对具体问题给出我的态度和回应

${this.getRoleLanguageGuidelines(this.selectedRole)}

请记住：我是对话的参与者，你帮我生成的是我要发送的回复内容。`;
    }

    getRoleLanguageGuidelines(roleType) {
        const guidelines = {
            'manager': `
我的语言特点：
- 决策明确："我建议..."、"我们这样安排..."、"我认为..."
- 关注全局："从我的角度看..."、"考虑到团队..."
- 适度权威："按我的计划..."、"我的决定是..."`,
            'executor': `
我的语言特点：
- 主动汇报："我的进展是..."、"我已经完成..."
- 寻求支持："我需要协助..."、"我建议..."
- 关注执行："我的具体安排..."、"我的时间表..."`,
            'peer': `
我的语言特点：
- 平等协商："我觉得..."、"我认为..."
- 互相支持："我来协助..."、"我们一起..."
- 建设性建议："我觉得可以..."、"我的想法是..."`,
            'expert': `
我的语言特点：
- 专业建议："从我的专业角度..."、"根据我的经验..."
- 解决方案："我建议的方案..."、"我推荐的做法..."
- 简单解释："我简单说就是..."、"我认为关键是..."`
        };
        return guidelines[roleType] || guidelines['peer'];
    }

    async copyReplyToClipboard() {
        const replyContent = document.getElementById('replyContent');
        const copyBtn = document.getElementById('copyReplyBtn');
        
        if (!replyContent.textContent) {
            this.showStatus('没有可复制的回复内容', 'error');
            return;
        }
        
        try {
            await navigator.clipboard.writeText(replyContent.textContent);
            
            // 临时更改按钮文本以提供反馈
            const originalText = copyBtn.textContent;
            copyBtn.textContent = 'Copied!';
            copyBtn.style.backgroundColor = '#4caf50';
            
            setTimeout(() => {
                copyBtn.textContent = originalText;
                copyBtn.style.backgroundColor = '#6264a7';
            }, 2000);
            
            this.showStatus('回复策略已复制到剪贴板', 'success');
        } catch (error) {
            console.error('复制失败:', error);
            this.showStatus('复制失败，请手动选择文本复制', 'error');
        }
    }

    clearReply() {
        const replyStrategyDiv = document.getElementById('replyStrategy');
        const replyContent = document.getElementById('replyContent');
        const intentSelectionDiv = document.getElementById('intentSelection');
        const roleSelectionDiv = document.getElementById('roleSelection');
        const currentUserInfo = document.getElementById('currentUserInfo');
        const chatCount = document.getElementById('chatCount');
        const promptPreviewDiv = document.getElementById('promptPreview');
        
        replyContent.textContent = '';
        replyStrategyDiv.style.display = 'none';
        intentSelectionDiv.style.display = 'none';
        roleSelectionDiv.style.display = 'none';
        
        // 隐藏prompt预览
        if (promptPreviewDiv) {
            promptPreviewDiv.style.display = 'none';
        }
        
        // 隐藏用户信息和消息计数
        currentUserInfo.style.display = 'none';
        chatCount.style.display = 'none';
        
        // 重置所有选择状态
        this.selectedIntent = null;
        this.selectedRole = null;
        this.isCustomIntent = false;
        this.chatData = null;  // 清除聊天数据
        document.getElementById('generateWithIntentBtn').disabled = true;
        document.getElementById('continueWithRoleBtn').disabled = true;
        
        // 清除选中状态
        const allIntentOptions = document.querySelectorAll('.intent-option');
        allIntentOptions.forEach(option => option.classList.remove('selected'));
        
        const allRoleOptions = document.querySelectorAll('.role-option');
        allRoleOptions.forEach(option => option.classList.remove('selected'));
        
        // 重置自定义意图表单
        this.resetCustomIntentForm();
        
        this.showStatus('所有内容已清空，可以重新开始', 'info');
    }

    

    prepareChatForAI() {
        const messages = this.chatData.messages;
        const currentUser = this.chatData.currentUser;
        let chatText = `聊天记录分析 (共${messages.length}条消息):\n`;
        
        if (currentUser && currentUser.name) {
            chatText += `当前用户: ${currentUser.name}\n\n`;
        }
        
        // 限制消息数量以避免超出token限制
        const maxMessages = 50;
        const recentMessages = messages.slice(-maxMessages);
        
        recentMessages.forEach((msg, index) => {
            const timestamp = msg.timestamp || '未知时间';
            const sender = msg.sender || '未知发送者';
            const content = msg.content || '无内容';
            
            // 标记当前用户的消息
            let senderLabel = sender;
            if (msg.isCurrentUser) {
                senderLabel = `${sender} (我)`;
            } else if (currentUser && currentUser.name && sender === currentUser.name) {
                senderLabel = `${sender} (我)`;
            }
            
            chatText += `[${timestamp}] ${senderLabel}: ${content}\n`;
        });
        
        if (messages.length > maxMessages) {
            chatText = `注意：由于消息过多，只显示最近${maxMessages}条消息。\n\n` + chatText;
        }
        
        return chatText;
    }

    async callAzureOpenAI(prompt) {
        // 使用预配置的Azure OpenAI设置
        const config = this.azureConfig;
        
        // 构建Azure OpenAI的API URL
        const url = `${config.endpoint}/openai/deployments/${config.deployment}/chat/completions?api-version=${config.apiVersion}`;

        console.log('🚀 开始API请求...');
        console.log('🔗 请求URL:', url);
        console.log('📝 请求内容长度:', prompt.length, '字符');

        const requestBody = {
            messages: [
                {
                    role: 'system',
                    content: '你是一个专业的职场沟通助手，擅长分析Teams聊天并提供简洁实用的回复建议。请始终从主用户的角度出发，为主用户生成合适的回复内容。回复要直接有效，符合日常工作沟通的习惯，保持专业但不过于正式。'
                },
                {
                    role: 'user',
                    content: prompt
                }
            ],
            max_completion_tokens: 4096,
        };

        console.log('📦 请求参数:', JSON.stringify(requestBody, null, 2));

        // 设置较长的超时时间，因为o3-mini需要推理时间
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 300000); // 5分钟超时，为o3-mini提供充足推理时间
        
        const startTime = Date.now();
        
        // 添加进度提示
        const progressInterval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - startTime) / 1000);
            if (elapsed > 15) { // 15秒后开始显示进度
                console.log(`🤔 o3-mini正在推理中... 已处理${elapsed}秒`);
            }
        }, 10000); // 每10秒更新一次

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'api-key': config.apiKey
                },
                body: JSON.stringify(requestBody),
                signal: controller.signal
            });

            clearTimeout(timeoutId);
            clearInterval(progressInterval); // 清除进度提示

            console.log('📡 API响应状态:', response.status);
            console.log('📡 API响应头:', Object.fromEntries(response.headers.entries()));

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                console.error('❌ API错误详情:', errorData);
                
                // 提供更友好的错误信息
                if (response.status === 401) {
                    throw new Error('API密钥验证失败，请检查配置');
                } else if (response.status === 404) {
                    throw new Error('AI服务端点未找到，请检查配置');
                } else if (response.status === 429) {
                    throw new Error('API请求频率过高，请稍后重试');
                } else if (response.status === 400) {
                    const errorMsg = errorData.error?.message || '请求参数错误';
                    throw new Error(`请求参数错误: ${errorMsg}`);
                } else {
                    throw new Error(`AI服务暂时不可用 (${response.status})，请稍后重试`);
                }
            }

            const data = await response.json();
            console.log('✅ API响应成功，开始处理数据...');
            
            if (!data.choices || !data.choices[0] || !data.choices[0].message) {
                console.error('❌ API响应格式异常:', data);
                throw new Error('AI服务响应异常，请重试');
            }

            // 🧠 详细处理推理过程输出 - 增强版本
            const choice = data.choices[0];
            let result = choice.message.content.trim();
            
            // 记录完整的AI响应数据供调试
            console.log('🔸 ===== 真实API响应数据 (直接来自Azure OpenAI) =====');
            console.log(JSON.stringify(data, null, 2));
            console.log('🔸 ===== 真实响应数据结束 =====');
            
            // 🧠 增强版推理过程检查
            let reasoningFound = false;
            let reasoningContent = '';
            let reasoningLocation = '';
            
            // 检查各种可能的推理过程字段位置
            const reasoningPaths = [
                { path: 'choice.message.reasoning', data: choice.message.reasoning, location: 'message.reasoning' },
                { path: 'choice.message.reasoning_content', data: choice.message.reasoning_content, location: 'message.reasoning_content' },
                { path: 'choice.message.internal_thoughts', data: choice.message.internal_thoughts, location: 'message.internal_thoughts' },
                { path: 'choice.message.thinking', data: choice.message.thinking, location: 'message.thinking' },
                { path: 'choice.message.chain_of_thought', data: choice.message.chain_of_thought, location: 'message.chain_of_thought' },
                { path: 'data.reasoning', data: data.reasoning, location: 'data.reasoning' },
                { path: 'data.reasoning_content', data: data.reasoning_content, location: 'data.reasoning_content' },
                { path: 'data.internal_thoughts', data: data.internal_thoughts, location: 'data.internal_thoughts' },
                { path: 'data.thinking', data: data.thinking, location: 'data.thinking' },
                { path: 'data.chain_of_thought', data: data.chain_of_thought, location: 'data.chain_of_thought' },
                { path: 'choice.reasoning', data: choice.reasoning, location: 'choice.reasoning' },
                { path: 'choice.reasoning_content', data: choice.reasoning_content, location: 'choice.reasoning_content' },
                { path: 'choice.internal_thoughts', data: choice.internal_thoughts, location: 'choice.internal_thoughts' },
                { path: 'choice.thinking', data: choice.thinking, location: 'choice.thinking' },
                { path: 'choice.chain_of_thought', data: choice.chain_of_thought, location: 'choice.chain_of_thought' }
            ];
            
            // 遍历所有可能的推理字段
            for (const reasoningPath of reasoningPaths) {
                if (reasoningPath.data) {
                    console.log(`🧠 发现AI推理过程 (${reasoningPath.location}):`);
                    console.log('📝 推理内容类型:', typeof reasoningPath.data);
                    console.log('📝 推理内容长度:', reasoningPath.data.length || '无长度属性');
                    console.log('🧠 完整推理过程文本:');
                    console.log('🎯' + '='.repeat(60) + '🎯');
                    console.log(reasoningPath.data);
                    console.log('🎯' + '='.repeat(60) + '🎯');
                    
                    reasoningContent = reasoningPath.data;
                    reasoningLocation = reasoningPath.location;
                    reasoningFound = true;
                    
                    // 如果推理内容很长，也显示字符统计
                    if (typeof reasoningPath.data === 'string') {
                        const wordCount = reasoningPath.data.split(/\s+/).length;
                        console.log(`📊 推理过程统计: ${reasoningPath.data.length}字符, 约${wordCount}词`);
                        
                        // 显示推理内容的前几行作为预览
                        const lines = reasoningPath.data.split('\n').slice(0, 3);
                        console.log('📋 推理过程预览:', lines.join(' | '));
                    }
                    
                    break; // 找到第一个有效的推理字段就停止
                }
            }
            
            if (!reasoningFound) {
                console.log('🧠 未在标准字段中找到推理过程');
                console.log('🧠 检查的字段列表:', reasoningPaths.map(p => p.location).join(', '));
                
                // 检查响应内容是否包含推理思路标记
                const reasoningMarkers = ['让我', '首先', '分析', '考虑', '思考', '我需要', '因此', '然后', '接下来', '综合'];
                const hasReasoningMarkers = reasoningMarkers.some(marker => result.includes(marker));
                
                if (hasReasoningMarkers) {
                    console.log('🧠 响应内容中发现推理思路标记');
                    console.log('🧠 推理标记:', reasoningMarkers.filter(marker => result.includes(marker)));
                    reasoningContent = '推理过程可能内置在响应内容中';
                }
            }

            // 检查usage信息中是否有推理相关信息
            if (data.usage) {
                console.log('🧠 API使用统计:', data.usage);
                if (data.usage.reasoning_tokens) {
                    console.log('🧠 推理Token使用量:', data.usage.reasoning_tokens);
                } else {
                    console.log('🧠 当前响应未包含推理Token统计');
                }
            }

            // 显示推理过程检查总结
            console.log('🧠 === 推理过程检查总结 ===');
            if (reasoningFound) {
                console.log(`✅ 推理过程已找到: ${reasoningLocation}`);
                console.log(`📊 推理内容类型: ${typeof reasoningContent}`);
                if (typeof reasoningContent === 'string') {
                    console.log(`📏 推理内容长度: ${reasoningContent.length}字符`);
                }
            } else {
                console.log('❌ 未找到独立的推理过程字段');
                console.log('💡 o3-mini的推理过程可能：');
                console.log('   • 内置在响应内容中（检查响应内容的推理标记）');
                console.log('   • 需要特定的API版本或参数配置');
                console.log('   • 当前API版本:', config.apiVersion);
                console.log('   • 当前推理级别: reasoning_effort="medium"');
            }
            console.log('🧠 === 推理过程检查完成 ===');

            console.log('✅ API请求完成，返回结果');
            return result;

        } catch (error) {
            clearTimeout(timeoutId);
            clearInterval(progressInterval); // 确保清除进度提示
            
            if (error.name === 'AbortError') {
                console.error('⏰ API请求超时 (5分钟)');
                throw new Error('AI请求超时，请稍后重试。o3-mini模型推理时间较长，已等待5分钟。');
            }
            
            console.error('❌ API请求失败:', error);
            throw error;
        }
    }

    buildPrompt(chatText) {
        const roleContext = this.getRoleContext(this.selectedRole);
        const currentUser = this.chatData?.currentUser;
        
        let userContext = '';
        if (currentUser && currentUser.name) {
            userContext = `\n【主用户身份】${currentUser.name}（聊天记录中标记为"(我)"的消息是用户的历史发言）`;
        }
        
        return `你是专业的回复生成助手。请基于以下信息，为我（主用户）生成回复建议。

【我的角色信息】
角色：${roleContext.name}
职责：${roleContext.responsibility}
沟通风格：${roleContext.style}${userContext}

【对话记录】
${chatText}

【分析要点】
• 我需要回应的核心问题是什么
• 其他人对我的期待和要求
• 适合我的回复语气和态度
• 我的下一步行动建议

【生成要求】
请为我生成1-2个简洁的回复选项：

✅ 回复内容特点：
- 站在我的立场直接回应核心问题
- 体现我作为${roleContext.name}的身份
- 语言自然、符合我的历史发言风格

✅ 回复格式：
- 用【选项1】【选项2】标记
- 每个选项提供不同的语气或角度
- 长度适中，不要过于冗长

✅ 语言风格：
- 简洁专业，不要套话
- 符合日常工作沟通习惯
- 如有建议要具体可行
- 体现我的立场和决策权

${this.getRoleLanguageGuidelines(this.selectedRole)}

请记住：我是对话的参与者，你帮我生成的是我要发送的回复内容。`;
    }

    async exportData() {
        if (!this.chatData) {
            this.showStatus('没有可导出的数据', 'error');
            return;
        }

        const format = document.getElementById('exportFormat').value;
        const exportBtn = document.getElementById('exportBtn');
        
        try {
            exportBtn.disabled = true;
            exportBtn.textContent = '导出中...';

            let content = '';
            let filename = '';
            let mimeType = '';

            switch (format) {
                case 'json':
                    content = JSON.stringify(this.chatData, null, 2);
                    filename = `teams-chat-${new Date().toISOString().split('T')[0]}.json`;
                    mimeType = 'application/json';
                    break;
                
                case 'txt':
                    content = this.formatAsText(this.chatData);
                    filename = `teams-chat-${new Date().toISOString().split('T')[0]}.txt`;
                    mimeType = 'text/plain';
                    break;
                
                case 'csv':
                    content = this.formatAsCSV(this.chatData);
                    filename = `teams-chat-${new Date().toISOString().split('T')[0]}.csv`;
                    mimeType = 'text/csv';
                    break;
            }

            // 创建下载链接
            const blob = new Blob([content], { type: mimeType });
            const url = URL.createObjectURL(blob);
            
            // 触发下载
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            a.click();
            
            URL.revokeObjectURL(url);
            this.showStatus('文件已下载', 'success');

        } catch (error) {
            console.error('Export error:', error);
            this.showStatus('导出失败: ' + error.message, 'error');
        } finally {
            exportBtn.disabled = false;
            exportBtn.textContent = 'Export Chat Data';
        }
    }

    // async saveChatJson() {
    //     if (!this.chatData) {
    //         this.showStatus('没有可保存的扫描数据，请先扫描', 'error');
    //         return;
    //     }
    //     try {
    //         const content = JSON.stringify(this.chatData, null, 2);
    //         const filename = `teams-chat-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    //         const blob = new Blob([content], { type: 'application/json' });
    //         const url = URL.createObjectURL(blob);
    //         const a = document.createElement('a');
    //         a.href = url;
    //         a.download = filename;
    //         a.click();
    //         URL.revokeObjectURL(url);
    //         this.showStatus('JSON 文件已保存', 'success');
    //     } catch (err) {
    //         console.error('Save JSON error:', err);
    //         this.showStatus('保存失败: ' + (err?.message || err), 'error');
    //     }
    // }

    formatAsText(data) {
        let text = `Teams聊天记录导出\n`;
        text += `导出时间: ${new Date().toLocaleString()}\n`;
        text += `聊天标题: ${data.chatTitle || '未知'}\n`;
        text += `消息数量: ${data.messages.length}\n`;
        text += `\n${'='.repeat(50)}\n\n`;

        data.messages.forEach((msg, index) => {
            text += `[${msg.timestamp || '未知时间'}] ${msg.sender || '未知发送者'}:\n`;
            text += `${msg.content || '无内容'}\n\n`;
        });

        return text;
    }

    formatAsCSV(data) {
        let csv = 'Index,Timestamp,Sender,Content\n';
        
        data.messages.forEach((msg, index) => {
            const timestamp = (msg.timestamp || '').replace(/"/g, '""');
            const sender = (msg.sender || '').replace(/"/g, '""');
            const content = (msg.content || '').replace(/"/g, '""').replace(/\n/g, ' ');
            
            csv += `${index + 1},"${timestamp}","${sender}","${content}"\n`;
        });

        return csv;
    }

    async showDebugInfo() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            this.showStatus('获取调试信息中...', 'info');
            
            const response = await chrome.tabs.sendMessage(tab.id, {
                action: 'getDebugInfo'
            });

            if (response && response.success) {
                // 创建调试信息窗口
                const debugWindow = window.open('', 'debug', 'width=800,height=600');
                debugWindow.document.write(`
                    <html>
                        <head>
                            <title>Teams Chat Reader Debug Info</title>
                            <style>
                                body { font-family: monospace; padding: 20px; }
                                pre { background: #f5f5f5; padding: 15px; border-radius: 5px; overflow: auto; }
                                .section { margin: 20px 0; }
                                .title { color: #6264a7; font-weight: bold; }
                            </style>
                        </head>
                        <body>
                            <h1>Teams Chat Reader Debug Information</h1>
                            <div class="section">
                                <div class="title">Basic Info:</div>
                                <pre>${JSON.stringify(response.debugInfo, null, 2)}</pre>
                            </div>
                            <div class="section">
                                <div class="title">Console Logs:</div>
                                <p>请打开浏览器开发者工具(F12)查看Console标签页中的详细日志。</p>
                            </div>
                        </body>
                    </html>
                `);
                
                this.showStatus('调试信息已显示', 'success');
            } else {
                throw new Error('无法获取调试信息');
            }
        } catch (error) {
            console.error('Debug info error:', error);
            this.showStatus('获取调试信息失败: ' + error.message, 'error');
        }
    }

    showPromptPreview(prompt, title = '当前使用的AI指令：') {
        // 创建prompt预览元素
        let promptPreviewDiv = document.getElementById('promptPreview');
        if (!promptPreviewDiv) {
            promptPreviewDiv = document.createElement('div');
            promptPreviewDiv.id = 'promptPreview';
            promptPreviewDiv.style.cssText = `
                background: #f8f9fa;
                border: 1px solid #e9ecef;
                border-radius: 8px;
                padding: 15px;
                margin: 15px 0;
                font-family: 'Consolas', 'Monaco', monospace;
                font-size: 12px;
                line-height: 1.4;
                color: #495057;
                max-height: 300px;
                overflow-y: auto;
                white-space: pre-wrap;
                word-wrap: break-word;
                position: relative;
                animation: fadeIn 0.3s ease-in;
            `;
            
            // 添加CSS动画
            const style = document.createElement('style');
            style.textContent = `
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(-10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                #promptPreview .prompt-title {
                    font-weight: bold;
                    color: #6264a7;
                    margin-bottom: 10px;
                    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                    font-size: 14px;
                }
                #promptPreview .prompt-content {
                    background: white;
                    padding: 12px;
                    border-radius: 4px;
                    border-left: 4px solid #6264a7;
                }
                #promptPreview .close-btn {
                    position: absolute;
                    top: 10px;
                    right: 15px;
                    background: none;
                    border: none;
                    font-size: 18px;
                    cursor: pointer;
                    color: #6c757d;
                    padding: 0;
                    width: 20px;
                    height: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                #promptPreview .close-btn:hover {
                    color: #495057;
                }
            `;
            document.head.appendChild(style);
            
            // 将预览插入到状态信息之后
            const statusElement = document.getElementById('status');
            statusElement.parentNode.insertBefore(promptPreviewDiv, statusElement.nextSibling);
        }
        
        // 设置内容
        promptPreviewDiv.innerHTML = `
            <div class="prompt-title">${title}</div>
            <div class="prompt-content">${this.escapeHtml(prompt)}</div>
            <button class="close-btn" onclick="this.parentElement.style.display='none'" title="隐藏提示">×</button>
        `;
        
        promptPreviewDiv.style.display = 'block';
        
        // 3秒后自动隐藏（可选）
        setTimeout(() => {
            if (promptPreviewDiv.style.display !== 'none') {
                promptPreviewDiv.style.opacity = '0.7';
            }
        }, 3000);
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showStatus(message, type) {
        const statusElement = document.getElementById('status');
        statusElement.textContent = message;
        statusElement.className = `status ${type}`;
        statusElement.style.display = 'block';
        
        // 3秒后自动隐藏成功消息
        if (type === 'success') {
            setTimeout(() => {
                statusElement.style.display = 'none';
            }, 3000);
        }
    }

    // 新增：查找引用消息方法
    async findQuotedMessage() {
        console.log('🔍 开始查找引用消息...');
        
        // 隐藏之前的结果和扫描按钮
        const quotedMessageInfo = document.getElementById('quotedMessageInfo');
        const scanAllChatBtn = document.getElementById('scanAllChatBtn');
        const scanResults = document.getElementById('scanAllChatResults');
        const filteredResults = document.getElementById('filteredMessagesResults');
        const contextualResults = document.getElementById('contextualAnalysisResults');
        
        if (quotedMessageInfo) {
            quotedMessageInfo.style.display = 'none';
        }
        if (scanAllChatBtn) {
            scanAllChatBtn.style.display = 'none';
        }
        if (scanResults) {
            scanResults.style.display = 'none';
        }
        if (filteredResults) {
            filteredResults.style.display = 'none';
        }
        if (contextualResults) {
            contextualResults.style.display = 'none';
        }
        
        try {
            // 获取当前活跃的标签页
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            console.log('📄 当前标签页:', tab);
            
            if (!tab) {
                this.showStatus('❌ 无法获取当前标签页', 'error');
                return;
            }

            // 检查是否为Teams页面
            if (!tab.url.includes('teams.microsoft.com')) {
                this.showStatus('❌ 请在Teams聊天页面使用此功能', 'error');
                console.log('❌ 当前页面URL不是Teams:', tab.url);
                return;
            }

            this.showStatus('🔍 正在查找引用消息...', 'info');
            console.log('✅ Teams页面检查通过，发送消息到content script...');

            // 向content script发送消息
            const response = await chrome.tabs.sendMessage(tab.id, {
                action: 'findQuotedMessage'
            });

            console.log('📨 收到content script响应:', response);

            if (response && response.success) {
                if (response.data) {
                    const info = response.data;
                    console.log('✅ 成功获取引用消息数据:', info);
                    
                    this.showStatus('✅ 找到引用消息', 'success');
                    this.displayQuotedMessage(info);
                } else {
                    this.showStatus('❌ 未找到引用消息', 'error');
                    console.log('❌ content script返回成功但没有数据');
                }
            } else {
                const errorMsg = response?.error || '未知错误';
                this.showStatus('❌ 查找失败: ' + errorMsg, 'error');
                console.error('❌ content script返回错误:', errorMsg);
            }

        } catch (error) {
            console.error('❌ 查找引用消息异常:', error);
            
            // 检查是否是content script未加载的问题
            if (error.message.includes('Could not establish connection')) {
                this.showStatus('❌ 无法连接到页面脚本，请刷新页面后重试', 'error');
            } else {
                this.showStatus('❌ 查找引用消息时发生错误: ' + error.message, 'error');
            }
        }
    }

    // 新增：显示引用消息信息
    displayQuotedMessage(info) {
        console.log('📄 显示引用消息信息:', info);
        
        // 隐藏之前的结果区域
        this.hideSubsequentResults();
        
        // 更新各个字段的内容
        document.getElementById('quotedSender').textContent = info.userName || '未知';
        document.getElementById('quotedContent').textContent = info.preview || '无内容';
        document.getElementById('quotedTimestamp').textContent = this.formatTimestamp(info.timestamp) || '未知';
        document.getElementById('quotedMessageId').textContent = info.messageId || '未知';
        
        // 显示信息区域
        const quotedMessageInfo = document.getElementById('quotedMessageInfo');
        if (quotedMessageInfo) {
            quotedMessageInfo.style.display = 'block';
            
            // 新流程：第一步显示扫描聊天记录按钮
            const scanBtn = document.getElementById('scanAllChatBtn');
            if (scanBtn) {
                scanBtn.style.display = 'block';
                scanBtn.disabled = false;
            }
            
            // 隐藏其他按钮，等后续步骤完成后再显示
            const generateBtn = document.getElementById('generateReplyIntentBtn');
            if (generateBtn) {
                generateBtn.style.display = 'none';
            }
            
            // 平滑滚动到显示区域
            quotedMessageInfo.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'nearest' 
            });
        }
    }

    // 新增：隐藏后续结果区域
    hideSubsequentResults() {
        // 隐藏意图选择区域
        const intentSelection = document.getElementById('intentSelection');
        if (intentSelection) intentSelection.style.display = 'none';
        
        // 隐藏扫描结果区域
        const scanResults = document.getElementById('scanAllChatResults');
        if (scanResults) scanResults.style.display = 'none';
        
        // 隐藏过滤结果区域
        const filteredResults = document.getElementById('filteredMessagesResults');
        if (filteredResults) filteredResults.style.display = 'none';
        
        // 隐藏对话分析区域
        const analysisContainer = document.getElementById('conversationAnalysis');
        if (analysisContainer) analysisContainer.style.display = 'none';
        
        // 隐藏上下文分析结果区域
        const contextualResults = document.getElementById('contextualAnalysisResults');
        if (contextualResults) contextualResults.style.display = 'none';
        
        // 隐藏回复策略区域
        const replyStrategy = document.getElementById('replyStrategy');
        if (replyStrategy) replyStrategy.style.display = 'none';
        
        // 重置按钮状态
        const filterBtn = document.getElementById('filterMessagesBtn');
        if (filterBtn) filterBtn.style.display = 'none';
    }

    // 新增：格式化时间戳
    formatTimestamp(timestamp) {
        if (!timestamp) return null;
        
        // 如果是数字时间戳
        if (typeof timestamp === 'number' || /^\d+$/.test(timestamp)) {
            try {
                const date = new Date(parseInt(timestamp));
                return date.toLocaleString('zh-CN', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                });
            } catch (e) {
                return timestamp.toString();
            }
        }
        
        // 如果已经是格式化的字符串，直接返回
        return timestamp.toString();
    }

    // HTML转义函数
    escapeHtml(unsafe) {
        if (typeof unsafe !== 'string') {
            return String(unsafe);
        }
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // 新增：基于引用消息生成回复意图
    async generateReplyIntentFromQuote() {
        console.log('🤖 开始基于引用消息生成回复意图...');
        
        // 检查是否有引用消息数据
        const quotedContent = document.getElementById('quotedContent').textContent;
        const quotedSender = document.getElementById('quotedSender').textContent;
        
        if (!quotedContent || quotedContent === '-' || quotedContent === '无内容') {
            this.showStatus('❌ 请先查找引用消息', 'error');
            return;
        }
        
        // 检查API配置
        if (!this.azureConfig) {
            this.showStatus('❌ 配置文件缺失，请检查config.local.js', 'error');
            return;
        }
        
        const generateBtn = document.getElementById('generateReplyIntentBtn');
        const originalText = generateBtn.textContent;
        
        try {
            generateBtn.disabled = true;
            generateBtn.textContent = '🤖 分析中...';
            this.showStatus('正在基于引用消息分析回复意图...', 'info');
            
            // 构建针对引用消息的回复意图分析提示
            const intentPrompt = this.buildQuoteReplyIntentPrompt(quotedContent, quotedSender);
            
            // 显示正在使用的prompt
            this.showPromptPreview(intentPrompt, '正在使用以下指令分析引用消息的回复意图：');
            
            // 调用AI分析
            const response = await this.callAzureOpenAI(intentPrompt);
            
            // 解析并显示意图分析结果
            const intents = this.parseIntentAnalysis(response);
            
            // 显示意图选择界面
            this.displayIntentOptions(intents);
            document.getElementById('intentSelection').style.display = 'block';
            
            // 隐藏其他区域
            document.getElementById('roleSelection').style.display = 'none';
            document.getElementById('replyStrategy').style.display = 'none';
            
            // 滚动到意图选择区域
            setTimeout(() => {
                document.getElementById('intentSelection').scrollIntoView({ 
                    behavior: 'smooth', 
                    block: 'nearest' 
                });
            }, 100);
            
            this.showStatus('✅ 基于引用消息的回复意图分析完成！', 'success');
            
        } catch (error) {
            console.error('❌ 引用消息回复意图分析失败:', error);
            this.showStatus('❌ 分析失败: ' + error.message, 'error');
        } finally {
            generateBtn.disabled = false;
            generateBtn.textContent = originalText;
        }
    }

    // 新增：构建基于引用消息的回复意图分析提示
    buildQuoteReplyIntentPrompt(quotedContent, quotedSender) {
        return `作为一个专业的聊天回复意图分析师，请基于以下引用消息分析可能的回复意图和策略。

**引用消息信息：**
发送人：${quotedSender}
消息内容：${quotedContent}

**分析要求：**
请深度分析这条引用消息的语境、语气、意图，然后提供针对性的回复策略。每个回复意图都要包含：
1. 具体的使用场景
2. 适用的上下文环境
3. 推荐的语气和风格
4. 预期达到的效果

**回复意图类型包括但不限于：**
1. 直接回答问题 - 当引用消息包含明确问题时
2. 提供补充信息 - 当引用消息需要更多细节时
3. 表达同意或反对 - 当引用消息表达观点时
4. 请求澄清 - 当引用消息不够清晰时
5. 分享相关经验 - 当可以提供类似经历时
6. 提出建议或解决方案 - 当引用消息反映问题时
7. 表达感谢或支持 - 当引用消息需要鼓励时
8. 推进讨论 - 当需要深入探讨时

**输出格式：**
请以JSON格式返回分析结果：
{
  "intents": [
    {
      "type": "回复意图类型",
      "title": "意图标题",
      "description": "详细描述这种回复意图的特点和适用场景",
      "scenario": "具体使用场景，包括什么情况下使用这种回复方式",
      "tone": "推荐的语气风格（如：专业、友好、简洁、详细等）",
      "objective": "这种回复想要达到的目标或效果",
      "example": "基于引用消息内容的具体示例回复"
    }
  ]
}

请确保返回的JSON格式正确，包含3-5个最相关且实用的回复意图。每个意图都要针对具体的引用消息内容进行定制化分析。`;
    }

    // 新增：智能过滤相关消息
    async filterRelevantMessages() {
        console.log('🎯 开始智能过滤相关消息...');
        
        // 获取引用消息信息
        const quotedInfo = this.getCurrentQuotedMessageInfo();
        if (!quotedInfo) {
            this.showStatus('❌ 请先查找引用消息', 'error');
            return;
        }
        
        // 获取扫描到的聊天数据
        if (!this.scannedChatData || !this.scannedChatData.messages) {
            this.showStatus('❌ 请先扫描聊天记录', 'error');
            return;
        }
        
        const filterBtn = document.getElementById('filterMessagesBtn');
        const originalText = filterBtn.textContent;
        
        try {
            filterBtn.disabled = true;
            filterBtn.textContent = '🎯 分析中...';
            this.showStatus('正在执行智能过滤分析...', 'info');
            
            // 执行多维度相关性分析
            const filteredMessages = this.performIntelligentFiltering(
                this.scannedChatData.messages, 
                quotedInfo,
                this.scannedChatData.currentUser
            );
            
            // 显示过滤结果
            this.displayFilteredResults(filteredMessages, quotedInfo);
            
            this.showStatus(`✅ 智能过滤完成！从 ${this.scannedChatData.messages.length} 条消息中筛选出 ${filteredMessages.length} 条相关消息`, 'success');
            
        } catch (error) {
            console.error('❌ 智能过滤失败:', error);
            this.showStatus('❌ 过滤失败: ' + error.message, 'error');
        } finally {
            filterBtn.disabled = false;
            filterBtn.textContent = originalText;
        }
    }
    
    // 获取当前引用消息信息
    getCurrentQuotedMessageInfo() {
        const sender = document.getElementById('quotedSender')?.textContent;
        const content = document.getElementById('quotedContent')?.textContent;
        const timestamp = document.getElementById('quotedTimestamp')?.textContent;
        const messageId = document.getElementById('quotedMessageId')?.textContent;
        
        if (!sender || !content || sender === '-' || content === '-') {
            return null;
        }
        
        return {
            userName: sender,
            preview: content,
            timestamp: timestamp,
            messageId: messageId
        };
    }
    
    // 执行智能过滤的核心算法
    performIntelligentFiltering(messages, quotedInfo, currentUser) {
        console.log('🧠 执行多维度相关性分析...');
        
        const quotedSender = quotedInfo.userName;
        const quotedContent = quotedInfo.preview.toLowerCase();
        const quotedWords = this.extractKeywords(quotedContent);
        
        // 解析引用消息时间
        let quotedTime = null;
        if (quotedInfo.timestamp && quotedInfo.timestamp !== '未知时间') {
            try {
                quotedTime = new Date(quotedInfo.timestamp);
            } catch (e) {
                console.log('无法解析引用消息时间:', quotedInfo.timestamp);
            }
        }
        
        const filteredMessages = [];
        
        messages.forEach((message, index) => {
            let relevanceScore = 0;
            const matchFactors = [];
            
            // 1. 内容语义相关性分析 (权重: 50% - 最重要)
            const contentRelevance = this.calculateContentRelevance(message.content, quotedWords, quotedContent);
            relevanceScore += contentRelevance.score;
            if (contentRelevance.reasons.length > 0) {
                matchFactors.push(...contentRelevance.reasons);
            }
            
            // 2. 对话上下文分析 (权重: 25% - 上下文连贯性)
            const contextRelevance = this.calculateContextRelevance(message, messages, index, quotedSender);
            relevanceScore += contextRelevance.score;
            if (contextRelevance.reasons.length > 0) {
                matchFactors.push(...contextRelevance.reasons);
            }
            
            // 3. 时间相关性分析 (权重: 15% - 时间临近性)
            const timeRelevance = this.calculateTimeRelevance(message.timestamp, quotedTime);
            relevanceScore += timeRelevance.score;
            if (timeRelevance.reasons.length > 0) {
                matchFactors.push(...timeRelevance.reasons);
            }
            
            // 4. 发送人相关性分析 (权重: 10% - 降低权重，仅作为辅助因子)
            const senderRelevance = this.calculateSenderRelevance(message.sender, quotedSender, currentUser);
            relevanceScore += senderRelevance.score;
            if (senderRelevance.reasons.length > 0) {
                matchFactors.push(...senderRelevance.reasons);
            }
            
            // 只保留相关度超过阈值的消息
            if (relevanceScore >= 25) { // 调整阈值确保质量
                filteredMessages.push({
                    ...message,
                    relevanceScore: Math.round(relevanceScore),
                    matchFactors: matchFactors,
                    originalIndex: index
                });
            }
        });
        
        // 按相关度和时间排序
        filteredMessages.sort((a, b) => {
            if (Math.abs(a.relevanceScore - b.relevanceScore) <= 5) {
                // 相关度相近时，按时间排序
                return new Date(b.timestamp) - new Date(a.timestamp);
            }
            return b.relevanceScore - a.relevanceScore;
        });
        
        console.log(`🎯 过滤完成，从 ${messages.length} 条消息中筛选出 ${filteredMessages.length} 条相关消息`);
        return filteredMessages.slice(0, 15); // 最多返回15条最相关的消息
    }
    
    // 改进的关键词提取算法
    extractKeywords(content) {
        if (!content) return [];
        
        const text = content.toLowerCase().trim();
        
        // 1. 移除标点符号并分词
        const words = text.replace(/[^\u4e00-\u9fa5\w\s]/g, ' ')
                         .split(/\s+/)
                         .filter(word => word.length > 1);
        
        // 2. 定义停用词（扩展版本）
        const stopWords = new Set([
            // 中文停用词
            '的', '了', '是', '在', '有', '和', '我', '你', '他', '她', '它', '们', '这', '那', '之', '于', '与', '或',
            '但', '而', '等', '及', '其', '以', '为', '由', '从', '到', '个', '些', '点', '次', '下', '上', '中',
            '内', '外', '前', '后', '时', '间', '年', '月', '日', '会', '要', '能', '都', '也', '还', '就', '只',
            '很', '比', '更', '最', '非', '不', '没', '可', '应', '该', '将', '已', '被', '让', '使', '把', '给',
            // 英文停用词
            'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'he', 'in', 'is', 'it',
            'its', 'of', 'on', 'that', 'the', 'to', 'was', 'will', 'with', 'can', 'have', 'had', 'this', 'they',
            'we', 'you', 'i', 'me', 'my', 'your', 'his', 'her', 'our', 'their', 'am', 'do', 'does', 'did'
        ]);
        
        // 3. 过滤停用词
        let keywords = words.filter(word => 
            !stopWords.has(word) && 
            word.length > 1 &&
            !/^\d+$/.test(word) // 过滤纯数字
        );
        
        // 4. 词频统计和重要性评分
        const wordFreq = {};
        keywords.forEach(word => {
            wordFreq[word] = (wordFreq[word] || 0) + 1;
        });
        
        // 5. 根据词频和词长度计算重要性
        const scoredWords = Object.entries(wordFreq).map(([word, freq]) => {
            let score = freq;
            
            // 词长度加权（长词更重要）
            if (word.length >= 4) score += 2;
            else if (word.length >= 3) score += 1;
            
            // 技术词汇加权
            const techWords = ['api', 'bug', 'test', 'code', 'data', 'file', 'system', 'project', 'task', 'issue'];
            if (techWords.some(tech => word.includes(tech) || tech.includes(word))) {
                score += 3;
            }
            
            // 中文专业词汇加权
            const professionalWords = ['项目', '任务', '功能', '需求', '问题', '解决', '方案', '建议', '文档', '测试', '开发'];
            if (professionalWords.some(prof => word.includes(prof) || prof.includes(word))) {
                score += 3;
            }
            
            return { word, score };
        });
        
        // 6. 按重要性排序并返回top关键词
        return scoredWords
            .sort((a, b) => b.score - a.score)
            .slice(0, 15) // 取前15个最重要的关键词
            .map(item => item.word);
    }
    
    // 计算发送人相关性 (降低权重，仅作为辅助因子)
    calculateSenderRelevance(messageSender, quotedSender, currentUser) {
        let score = 0;
        const reasons = [];
        
        if (messageSender === quotedSender) {
            score += 10; // 大幅降低：同一发送人权重从40降到10
            reasons.push(`同一发送人: ${quotedSender}`);
        } else if (currentUser && messageSender === currentUser.name) {
            score += 8; // 降低：当前用户消息权重从25降到8
            reasons.push('当前用户的消息');
        } else {
            score += 5; // 其他参与者的消息，权重不变
        }
        
        return { score, reasons };
    }
    
    // 计算内容相关性 (主要评分因子，权重50%)
    calculateContentRelevance(messageContent, quotedWords, quotedContent) {
        let score = 0;
        const reasons = [];
        
        if (!messageContent) return { score, reasons };
        
        const content = messageContent.toLowerCase();
        const messageWords = this.extractKeywords(content);
        
        // 1. 关键词匹配分析 - 提高权重
        const matchedWords = quotedWords.filter(word => 
            messageWords.some(mWord => mWord.includes(word) || word.includes(mWord))
        );
        
        if (matchedWords.length > 0) {
            const keywordMatchRatio = matchedWords.length / Math.max(quotedWords.length, 1);
            const keywordScore = keywordMatchRatio * 30; // 从20提高到30
            score += keywordScore;
            reasons.push(`关键词匹配: ${matchedWords.slice(0, 3).join(', ')}${matchedWords.length > 3 ? '...' : ''}`);
        }
        
        // 2. 主题语义相关性 - 新增更精准的主题匹配
        const topicRelevance = this.calculateTopicRelevance(content, quotedContent);
        score += topicRelevance.score;
        if (topicRelevance.reasons.length > 0) {
            reasons.push(...topicRelevance.reasons);
        }
        
        // 3. 直接文本包含 - 提高权重
        if (content.includes(quotedContent.substring(0, 20))) {
            score += 20; // 从15提高到20
            reasons.push('包含引用消息片段');
        }
        
        // 4. 问答关系检测 - 保持权重
        if (this.detectQuestionAnswerRelation(quotedContent, content)) {
            score += 15; // 从10提高到15
            reasons.push('可能的问答关系');
        }
        
        // 5. 新增：语义相似度检测
        const semanticSimilarity = this.calculateSemanticSimilarity(quotedContent, content);
        score += semanticSimilarity.score;
        if (semanticSimilarity.reasons.length > 0) {
            reasons.push(...semanticSimilarity.reasons);
        }
        
        return { score, reasons };
    }
    
    // 新增：计算主题相关性
    calculateTopicRelevance(messageContent, quotedContent) {
        let score = 0;
        const reasons = [];
        
        // 定义主题关键词组
        const topicCategories = {
            '项目管理': ['项目', '任务', '进度', 'deadline', '计划', '安排', '完成', '交付'],
            '技术讨论': ['代码', '开发', '测试', 'bug', '功能', '需求', '技术', 'api'],
            '会议相关': ['会议', '讨论', '决定', '建议', '意见', 'meeting', '决策'],
            '问题解决': ['问题', '解决', '方案', '建议', '帮助', '支持', '处理'],
            '文档资料': ['文档', '资料', '信息', '数据', '报告', '说明', '材料']
        };
        
        // 检测引用消息的主题类别
        const quotedTopics = [];
        for (const [category, keywords] of Object.entries(topicCategories)) {
            const matchCount = keywords.filter(keyword => quotedContent.includes(keyword)).length;
            if (matchCount > 0) {
                quotedTopics.push({ category, matchCount });
            }
        }
        
        // 检测消息内容的主题类别
        const messageTopics = [];
        for (const [category, keywords] of Object.entries(topicCategories)) {
            const matchCount = keywords.filter(keyword => messageContent.includes(keyword)).length;
            if (matchCount > 0) {
                messageTopics.push({ category, matchCount });
            }
        }
        
        // 计算主题重叠度
        quotedTopics.forEach(quotedTopic => {
            const matchingMessageTopic = messageTopics.find(mt => mt.category === quotedTopic.category);
            if (matchingMessageTopic) {
                const topicScore = Math.min(quotedTopic.matchCount, matchingMessageTopic.matchCount) * 5;
                score += topicScore;
                reasons.push(`主题匹配: ${quotedTopic.category}`);
            }
        });
        
        return { score, reasons };
    }
    
    // 新增：计算语义相似度
    calculateSemanticSimilarity(quotedContent, messageContent) {
        let score = 0;
        const reasons = [];
        
        // 1. 动词相似性检测
        const quotedVerbs = this.extractVerbs(quotedContent);
        const messageVerbs = this.extractVerbs(messageContent);
        const verbMatches = quotedVerbs.filter(verb => messageVerbs.includes(verb));
        
        if (verbMatches.length > 0) {
            score += verbMatches.length * 3;
            reasons.push(`动作相似: ${verbMatches.slice(0, 2).join(', ')}`);
        }
        
        // 2. 实体相似性检测（人名、地名、产品名等）
        const quotedEntities = this.extractEntities(quotedContent);
        const messageEntities = this.extractEntities(messageContent);
        const entityMatches = quotedEntities.filter(entity => messageEntities.includes(entity));
        
        if (entityMatches.length > 0) {
            score += entityMatches.length * 4;
            reasons.push(`实体匹配: ${entityMatches.slice(0, 2).join(', ')}`);
        }
        
        // 3. 情感倾向相似性
        const quotedSentiment = this.analyzeSentiment(quotedContent);
        const messageSentiment = this.analyzeSentiment(messageContent);
        
        if (quotedSentiment === messageSentiment && quotedSentiment !== 'neutral') {
            score += 5;
            reasons.push(`情感倾向相同: ${quotedSentiment}`);
        }
        
        return { score, reasons };
    }
    
    // 新增：提取动词
    extractVerbs(content) {
        const verbs = ['做', '完成', '开始', '结束', '讨论', '决定', '解决', '处理', '发送', '接收', '创建', '删除', '修改', '更新', '测试', '开发', '设计'];
        return verbs.filter(verb => content.includes(verb));
    }
    
    // 新增：提取实体
    extractEntities(content) {
        const entities = [];
        
        // 简单的实体提取：大写字母开头的词
        const words = content.split(/\s+/);
        words.forEach(word => {
            // 检测可能的专有名词（大写字母开头，长度>2）
            if (/^[A-Z][a-zA-Z]{2,}/.test(word) || /^[A-Z]+$/.test(word)) {
                entities.push(word.toLowerCase());
            }
        });
        
        return [...new Set(entities)]; // 去重
    }
    
    // 新增：简单的情感分析
    analyzeSentiment(content) {
        const positiveWords = ['好', '不错', '优秀', '成功', '完成', '满意', '赞', '同意'];
        const negativeWords = ['问题', '错误', '失败', '不好', '困难', '麻烦', '不对'];
        
        const positiveCount = positiveWords.filter(word => content.includes(word)).length;
        const negativeCount = negativeWords.filter(word => content.includes(word)).length;
        
        if (positiveCount > negativeCount) return 'positive';
        if (negativeCount > positiveCount) return 'negative';
        return 'neutral';
    }
    
    // 计算时间相关性 (适中权重，15%)
    calculateTimeRelevance(messageTimestamp, quotedTime) {
        let score = 0;
        const reasons = [];
        
        if (!quotedTime || !messageTimestamp || messageTimestamp === '未知时间') {
            return { score, reasons };
        }
        
        try {
            const messageTime = new Date(messageTimestamp);
            const timeDiff = Math.abs(quotedTime.getTime() - messageTime.getTime());
            const minutesDiff = timeDiff / (1000 * 60);
            const hoursDiff = timeDiff / (1000 * 60 * 60);
            const daysDiff = timeDiff / (1000 * 60 * 60 * 24);
            
            // 时间窗口评分（更细致的时间分层）
            if (minutesDiff <= 5) {
                score = 20; // 5分钟内，即时回复
                reasons.push('即时回复 (5分钟内)');
            } else if (minutesDiff <= 30) {
                score = 15; // 30分钟内，快速回复
                reasons.push('快速回复 (30分钟内)');
            } else if (hoursDiff <= 2) {
                score = 12; // 2小时内，及时回复
                reasons.push('及时回复 (2小时内)');
            } else if (hoursDiff <= 8) {
                score = 8; // 工作日内回复
                reasons.push('工作日内回复');
            } else if (daysDiff <= 1) {
                score = 6; // 当天回复
                reasons.push('当天回复');
            } else if (daysDiff <= 3) {
                score = 4; // 3天内回复
                reasons.push('近期回复 (3天内)');
            } else if (daysDiff <= 7) {
                score = 2; // 一周内回复
                reasons.push('本周回复');
            } else {
                score = 0; // 超过一周，时间关联性很低
                if (daysDiff <= 30) {
                    reasons.push('较久前的消息 (本月内)');
                } else {
                    reasons.push('很久前的消息');
                }
            }
            
            // 检查是否在同一时间段（工作时间vs非工作时间）
            const quotedHour = quotedTime.getHours();
            const messageHour = messageTime.getHours();
            
            const isWorkTime = (hour) => hour >= 9 && hour <= 18;
            
            if (isWorkTime(quotedHour) === isWorkTime(messageHour)) {
                score += 2; // 同一时间段的消息更相关
                reasons.push(isWorkTime(quotedHour) ? '同为工作时间' : '同为非工作时间');
            }
            
            // 检查是否在同一天的相似时间点
            if (daysDiff < 1 && Math.abs(quotedHour - messageHour) <= 2) {
                score += 3; // 同一天相似时间点
                reasons.push('相似时间点');
            }
            
        } catch (e) {
            console.log('时间比较失败:', messageTimestamp);
        }
        
        return { score, reasons };
    }
    
    // 计算上下文相关性 (权重25%，优化的会话脉络分析)
    calculateContextRelevance(message, allMessages, currentIndex, quotedSender) {
        let score = 0;
        const reasons = [];
        
        // 1. 对话流程分析 - 检查前后消息的关联性
        const contextWindow = 5; // 扩大到前后5条消息
        let contextMatches = 0;
        let immediateContext = 0;
        let topicContinuity = 0;
        
        const messageContent = message.content.toLowerCase();
        const currentSender = message.sender;
        
        // 分析上下文窗口内的消息
        for (let i = Math.max(0, currentIndex - contextWindow); 
             i <= Math.min(allMessages.length - 1, currentIndex + contextWindow); 
             i++) {
            if (i === currentIndex) continue;
            
            const contextMessage = allMessages[i];
            const contextContent = contextMessage.content.toLowerCase();
            const distance = Math.abs(i - currentIndex);
            
            // 检查发送者关联性
            if (contextMessage.sender === quotedSender) {
                const proximityBonus = Math.max(0, 5 - distance); // 距离越近分数越高
                contextMatches += proximityBonus;
                
                if (distance <= 2) {
                    immediateContext += 1;
                }
            }
            
            // 检查话题连续性 - 关键词重叠
            const contextKeywords = this.extractKeywords(contextContent);
            const messageKeywords = this.extractKeywords(messageContent);
            const keywordOverlap = contextKeywords.filter(kw => 
                messageKeywords.some(mk => mk.includes(kw) || kw.includes(mk))
            ).length;
            
            if (keywordOverlap > 0) {
                topicContinuity += keywordOverlap * Math.max(0, 3 - distance * 0.5);
            }
        }
        
        // 2. 对话模式识别
        const dialoguePatterns = this.detectDialoguePatterns(message, allMessages, currentIndex, quotedSender);
        score += dialoguePatterns.score;
        reasons.push(...dialoguePatterns.reasons);
        
        // 3. 基于分析结果计算分数
        if (contextMatches > 0) {
            score += Math.min(contextMatches, 15); // 最高15分
            reasons.push(`上下文关联 (关联度: ${Math.round(contextMatches)})`);
        }
        
        if (immediateContext > 0) {
            score += immediateContext * 5; // 紧邻消息加分
            reasons.push(`即时上下文 (${immediateContext}条紧邻消息)`);
        }
        
        if (topicContinuity > 0) {
            const continuityScore = Math.min(Math.round(topicContinuity), 10);
            score += continuityScore;
            reasons.push(`话题连续性 (连续度: ${continuityScore})`);
        }
        
        // 4. 会话状态检测
        const conversationState = this.analyzeConversationState(message, allMessages, currentIndex);
        score += conversationState.score;
        if (conversationState.reasons.length > 0) {
            reasons.push(...conversationState.reasons);
        }
        
        return { score, reasons };
    }
    
    // 新增：检测对话模式
    detectDialoguePatterns(message, allMessages, currentIndex, quotedSender) {
        let score = 0;
        const reasons = [];
        
        const messageContent = message.content.toLowerCase();
        const messageSender = message.sender;
        
        // 1. 问答模式检测
        if (currentIndex > 0) {
            const previousMessage = allMessages[currentIndex - 1];
            if (previousMessage.sender === quotedSender) {
                const isQuestionAnswer = this.detectQuestionAnswerRelation(previousMessage.content, messageContent);
                if (isQuestionAnswer) {
                    score += 10;
                    reasons.push('问答对话模式');
                }
            }
        }
        
        // 2. 讨论线程检测
        let threadLength = 0;
        let i = currentIndex - 1;
        while (i >= 0 && threadLength < 5) {
            const prevMsg = allMessages[i];
            if (prevMsg.sender === quotedSender || prevMsg.sender === messageSender) {
                threadLength++;
            } else {
                break;
            }
            i--;
        }
        
        if (threadLength >= 3) {
            score += 8;
            reasons.push(`讨论线程 (${threadLength}条连续消息)`);
        }
        
        // 3. 回复链检测
        const replyIndicators = ['回复', '答复', '回答', 'reply', 'response', '@' + quotedSender];
        const hasReplyIndicator = replyIndicators.some(indicator => messageContent.includes(indicator));
        
        if (hasReplyIndicator) {
            score += 6;
            reasons.push('明确回复标识');
        }
        
        return { score, reasons };
    }
    
    // 新增：分析会话状态
    analyzeConversationState(message, allMessages, currentIndex) {
        let score = 0;
        const reasons = [];
        
        const messageContent = message.content.toLowerCase();
        
        // 1. 会话开启/结束检测
        const openingWords = ['开始', '启动', '初始', 'start', 'begin', 'initiate'];
        const closingWords = ['完成', '结束', '总结', 'done', 'finish', 'complete', 'summary'];
        
        const isOpening = openingWords.some(word => messageContent.includes(word));
        const isClosing = closingWords.some(word => messageContent.includes(word));
        
        if (isOpening) {
            score += 5;
            reasons.push('会话开启信号');
        }
        
        if (isClosing) {
            score += 5;
            reasons.push('会话结束信号');
        }
        
        // 2. 决策点检测
        const decisionWords = ['决定', '确定', '选择', 'decide', 'choose', 'determine'];
        const isDecision = decisionWords.some(word => messageContent.includes(word));
        
        if (isDecision) {
            score += 6;
            reasons.push('决策关键点');
        }
        
        // 3. 行动计划检测
        const actionWords = ['计划', '安排', '执行', '实施', 'plan', 'schedule', 'execute'];
        const isAction = actionWords.some(word => messageContent.includes(word));
        
        if (isAction) {
            score += 4;
            reasons.push('行动计划');
        }
        
        return { score, reasons };
    }
    
    // 检测问答关系
    detectQuestionAnswerRelation(quotedContent, messageContent) {
        const questionIndicators = ['什么', '怎么', '如何', '为什么', '吗', '？', '?', 'what', 'how', 'why', 'when', 'where'];
        const answerIndicators = ['是', '可以', '能', '不能', '应该', '建议', 'yes', 'no', 'can', 'should', 'recommend'];
        
        const hasQuestion = questionIndicators.some(indicator => quotedContent.includes(indicator));
        const hasAnswer = answerIndicators.some(indicator => messageContent.includes(indicator));
        
        return hasQuestion && hasAnswer;
    }
    
    // 显示过滤结果
    displayFilteredResults(filteredMessages, quotedInfo) {
        const resultsContainer = document.getElementById('filteredMessagesResults');
        const messagesList = document.getElementById('filteredMessagesList');
        
        if (!resultsContainer || !messagesList) {
            console.error('过滤结果显示元素未找到');
            return;
        }
        
        // 更新汇总信息
        document.getElementById('filteredCount').textContent = filteredMessages.length;
        
        // 计算时间范围
        if (filteredMessages.length > 0) {
            const times = filteredMessages.map(msg => new Date(msg.timestamp)).filter(time => !isNaN(time));
            if (times.length > 0) {
                const earliest = new Date(Math.min(...times));
                const latest = new Date(Math.max(...times));
                document.getElementById('timeRange').textContent = 
                    `${earliest.toLocaleDateString()} - ${latest.toLocaleDateString()}`;
            }
        }
        
        // 清空消息列表
        messagesList.innerHTML = '';
        
        if (filteredMessages.length === 0) {
            messagesList.innerHTML = '<div style="text-align: center; color: #666; padding: 20px;">未找到相关消息</div>';
        } else {
            filteredMessages.forEach((message, index) => {
                const messageDiv = document.createElement('div');
                messageDiv.className = 'filtered-message-item';
                
                const displayContent = message.content.length > 200 
                    ? message.content.substring(0, 200) + '...' 
                    : message.content;
                
                messageDiv.innerHTML = `
                    <div class="filtered-message-header">
                        <div class="filtered-message-sender">${this.escapeHtml(message.sender)}${message.isCurrentUser ? ' (你)' : ''}</div>
                        <div class="filtered-message-relevance">${message.relevanceScore}%</div>
                    </div>
                    <div class="filtered-message-content">${this.escapeHtml(displayContent)}</div>
                    <div class="filtered-message-meta">
                        <span>${this.formatTimestamp(message.timestamp)}</span>
                        <span>消息 #${message.originalIndex + 1}</span>
                    </div>
                    <div class="filtered-message-reasons">
                        匹配因子: ${message.matchFactors.join(' • ')}
                    </div>
                `;
                
                messagesList.appendChild(messageDiv);
            });
        }
        
        // 显示结果区域
        resultsContainer.style.display = 'block';
        
        // 启用后续操作按钮
        const generateContextualReplyBtn = document.getElementById('generateContextualReplyBtn');
        if (generateContextualReplyBtn) {
            generateContextualReplyBtn.disabled = false;
        }
        
        // 存储过滤结果供后续使用
        this.filteredChatData = filteredMessages;
        
        // 滚动到结果区域
        resultsContainer.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'nearest' 
        });
    }

    // 修改：基于上下文分析意图并生成回复 (新流程的核心方法)
    async generateContextualReply() {
        if (!this.filteredChatData || this.filteredChatData.length === 0) {
            this.showStatus('❌ 请先执行智能过滤', 'error');
            return;
        }
        
        const quotedInfo = this.getCurrentQuotedMessageInfo();
        if (!quotedInfo) {
            this.showStatus('❌ 引用消息信息丢失', 'error');
            return;
        }
        
        const btn = document.getElementById('generateContextualReplyBtn');
        const originalText = btn.textContent;
        
        try {
            btn.disabled = true;
            btn.textContent = '🧠 分析意图中...';
            this.showStatus('基于完整上下文分析回复意图...', 'info');
            
            // 第一步：基于完整上下文分析意图
            const intentAnalysisPrompt = this.buildContextualIntentAnalysisPrompt(this.filteredChatData, quotedInfo);
            this.lastIntentPrompt = intentAnalysisPrompt; // 保存prompt用于显示
            const intentAnalysis = await this.callAzureOpenAI(intentAnalysisPrompt, 'intent-analysis');
            
            btn.textContent = '🤖 生成回复中...';
            this.showStatus('基于分析出的意图生成精准回复...', 'info');
            
            // 第二步：基于分析出的意图生成回复
            const replyPrompt = this.buildContextualReplyPromptWithIntent(this.filteredChatData, quotedInfo, intentAnalysis);
            this.lastReplyPrompt = replyPrompt; // 保存prompt用于显示
            const finalReply = await this.callAzureOpenAI(replyPrompt, 'contextual-reply');
            
            // 显示完整的分析和回复结果
            this.displayContextualAnalysisAndReply(intentAnalysis, finalReply, quotedInfo);
            
            this.showStatus('✅ 基于完整上下文的意图分析和回复生成完成！', 'success');
            
        } catch (error) {
            console.error('生成上下文回复失败:', error);
            this.showStatus('❌ 生成失败: ' + error.message, 'error');
        } finally {
            btn.disabled = false;
            btn.textContent = originalText;
        }
    }
    
    // 新增：构建基于上下文的意图分析prompt
    buildContextualIntentAnalysisPrompt(filteredMessages, quotedInfo) {
        let prompt = `你是一个专业的对话意图分析师。请基于完整的对话上下文，深度分析用户对引用消息的回复意图。

## 引用消息信息
- 发送人: ${quotedInfo.userName}
- 内容: "${quotedInfo.preview}"
- 时间: ${quotedInfo.timestamp}

## 相关对话上下文 (${filteredMessages.length}条消息，按相关性排序)
`;
        
        filteredMessages.forEach((msg, index) => {
            prompt += `
### 消息 ${index + 1} (相关性: ${msg.relevanceScore}%)
- 发送人: ${msg.sender}${msg.isCurrentUser ? ' (当前用户)' : ''}
- 内容: "${msg.content}"
- 时间: ${msg.timestamp}
- 匹配因子: ${msg.matchFactors.join(', ')}
`;
        });
        
        prompt += `

## 分析任务
请基于以上完整的对话上下文，分析当前用户对引用消息的最佳回复意图。请提供：

### 1. 上下文理解
- 对话的主要话题和发展脉络
- 引用消息在对话中的角色和重要性
- 各参与者的立场和观点

### 2. 意图识别 (提供3个最可能的意图选项)
每个意图包含：
- **标题**: 简洁的意图描述
- **场景**: 什么情况下应该使用这个意图
- **目标**: 这个回复想要达到的效果
- **语气**: 推荐的语气风格
- **理由**: 为什么在当前上下文下这个意图合适

### 3. 推荐意图
基于上下文分析，推荐最合适的意图及其理由。

请以JSON格式回复：
{
  "contextAnalysis": {
    "mainTopic": "对话主要话题",
    "conversationFlow": "对话发展脉络",
    "quotedMessageRole": "引用消息的作用",
    "participantStances": "参与者立场分析"
  },
  "intentOptions": [
    {
      "title": "意图标题",
      "scenario": "适用场景",
      "objective": "预期目标",
      "tone": "推荐语气",
      "reasoning": "选择理由"
    }
  ],
  "recommendedIntent": {
    "title": "推荐意图标题",
    "reasoning": "推荐理由"
  }
}`;
        
        return prompt;
    }
    
    // 新增：构建带意图的回复生成prompt
    buildContextualReplyPromptWithIntent(filteredMessages, quotedInfo, intentAnalysis) {
        let prompt = `基于刚才的意图分析，现在请生成具体的回复内容。

## 意图分析结果
${intentAnalysis}

## 回复生成要求
请根据推荐的意图，生成3个不同风格的具体回复选项：

1. **简洁直接版**: 简短明了，直接回应
2. **专业详细版**: 更加详细和专业的回应
3. **友好协作版**: 更加友好和协作性的回应

每个回复选项请包含：
- 具体的回复内容
- 适用场景说明
- 预期效果

请以JSON格式回复：
{
  "replies": [
    {
      "style": "简洁直接",
      "content": "具体回复内容",
      "scenario": "适用场景",
      "expectedEffect": "预期效果"
    }
  ]
}`;
        
        return prompt;
    }
    
    // 新增：显示上下文分析和回复结果
    displayContextualAnalysisAndReply(intentAnalysis, replyResult, quotedInfo) {
        // 创建或更新结果显示区域
        let resultsContainer = document.getElementById('contextualAnalysisResults');
        if (!resultsContainer) {
            resultsContainer = document.createElement('div');
            resultsContainer.id = 'contextualAnalysisResults';
            resultsContainer.className = 'contextual-analysis-results';
            
            const filteredResults = document.getElementById('filteredMessagesResults');
            filteredResults.parentNode.insertBefore(resultsContainer, filteredResults.nextSibling);
        }
        
        resultsContainer.innerHTML = `
            <h3>🧠 上下文意图分析 & 智能回复</h3>
            
            <div class="analysis-section">
                <h4>📊 意图分析结果</h4>
                <div class="context-analysis-content">
                    ${this.formatAnalysisResult(intentAnalysis)}
                </div>
            </div>
            
            <div class="reply-section">
                <h4>💬 智能回复选项</h4>
                <div class="reply-options-content">
                    ${this.formatReplyResult(replyResult)}
                </div>
            </div>
            
            <div class="prompt-section">
                <h4>🔧 查看使用的分析Prompt</h4>
                <button class="show-prompt-btn" onclick="this.nextSibling.style.display = this.nextSibling.style.display === 'none' ? 'block' : 'none'; this.textContent = this.textContent === '🔧 查看使用的分析Prompt' ? '🔼 隐藏Prompt' : '🔧 查看使用的分析Prompt'">🔧 查看使用的分析Prompt</button>
                <div class="prompt-content" style="display: none;">
                    <div class="prompt-item">
                        <h5>意图分析Prompt:</h5>
                        <pre class="prompt-text">${this.escapeHtml(this.lastIntentPrompt || '暂无')}</pre>
                    </div>
                    <div class="prompt-item">
                        <h5>回复生成Prompt:</h5>
                        <pre class="prompt-text">${this.escapeHtml(this.lastReplyPrompt || '暂无')}</pre>
                    </div>
                </div>
            </div>
        `;
        
        // 添加样式
        this.addContextualAnalysisStyles();
        
        resultsContainer.style.display = 'block';
        
        // 滚动到结果区域
        resultsContainer.scrollIntoView({ 
            behavior: 'smooth', 
            block: 'nearest' 
        });
    }
    
    // 添加上下文分析样式
    addContextualAnalysisStyles() {
        if (!document.getElementById('contextualAnalysisStyles')) {
            const style = document.createElement('style');
            style.id = 'contextualAnalysisStyles';
            style.textContent = `
                .contextual-analysis-results {
                    margin-top: 15px;
                    padding: 15px;
                    background-color: #e8f5e8;
                    border-radius: 8px;
                    border: 2px solid #4caf50;
                    animation: fadeIn 0.3s ease-in-out;
                }
                
                .contextual-analysis-results h3 {
                    margin: 0 0 15px 0;
                    color: #2e7d32;
                    font-size: 16px;
                }
                
                .analysis-section, .reply-section, .prompt-section {
                    background-color: white;
                    padding: 12px;
                    margin-bottom: 12px;
                    border-radius: 6px;
                    border-left: 4px solid #4caf50;
                }
                
                .analysis-section h4, .reply-section h4, .prompt-section h4 {
                    margin: 0 0 10px 0;
                    color: #2e7d32;
                    font-size: 14px;
                }
                
                .context-analysis-card {
                    background-color: #f8f9fa;
                    border: 1px solid #dee2e6;
                    border-radius: 6px;
                    padding: 12px;
                    margin-bottom: 10px;
                }
                
                .context-analysis-card h5 {
                    margin: 0 0 8px 0;
                    color: #2e7d32;
                    font-size: 13px;
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }
                
                .context-analysis-card .content {
                    font-size: 12px;
                    line-height: 1.4;
                    color: #495057;
                }
                
                .intent-options {
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                    margin-top: 10px;
                }
                
                .intent-option {
                    background-color: #e3f2fd;
                    border: 1px solid #90caf9;
                    border-radius: 6px;
                    padding: 10px;
                }
                
                .intent-option.recommended {
                    background-color: #e8f5e8;
                    border: 2px solid #4caf50;
                }
                
                .intent-title {
                    font-weight: bold;
                    color: #1976d2;
                    margin-bottom: 6px;
                    font-size: 13px;
                }
                
                .intent-title.recommended {
                    color: #2e7d32;
                }
                
                .intent-details {
                    font-size: 12px;
                    line-height: 1.3;
                    color: #495057;
                }
                
                .recommended-badge {
                    background-color: #4caf50;
                    color: white;
                    padding: 2px 8px;
                    border-radius: 12px;
                    font-size: 10px;
                    font-weight: bold;
                    margin-left: 8px;
                }
                
                .reply-options {
                    display: flex;
                    flex-direction: column;
                    gap: 15px;
                    margin-top: 10px;
                }
                
                .reply-option {
                    background-color: #fff3e0;
                    border: 1px solid #ffb74d;
                    border-radius: 8px;
                    padding: 12px;
                }
                
                .reply-style {
                    font-weight: bold;
                    color: #f57c00;
                    margin-bottom: 8px;
                    font-size: 14px;
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }
                
                .reply-content {
                    background-color: white;
                    border: 1px solid #e0e0e0;
                    border-radius: 4px;
                    padding: 10px;
                    font-size: 13px;
                    line-height: 1.4;
                    color: #333;
                    margin-bottom: 8px;
                    font-style: italic;
                }
                
                .reply-meta {
                    font-size: 11px;
                    color: #666;
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                }
                
                .reply-meta .scenario {
                    color: #1976d2;
                }
                
                .reply-meta .effect {
                    color: #388e3c;
                }
                
                .show-prompt-btn {
                    background-color: #6c757d;
                    color: white;
                    border: none;
                    padding: 8px 12px;
                    border-radius: 4px;
                    font-size: 12px;
                    cursor: pointer;
                    transition: background-color 0.3s;
                    margin-bottom: 10px;
                }
                
                .show-prompt-btn:hover {
                    background-color: #5a6268;
                }
                
                .prompt-content {
                    background-color: #f8f9fa;
                    border: 1px solid #dee2e6;
                    border-radius: 4px;
                    padding: 12px;
                }
                
                .prompt-item {
                    margin-bottom: 15px;
                }
                
                .prompt-item:last-child {
                    margin-bottom: 0;
                }
                
                .prompt-item h5 {
                    margin: 0 0 8px 0;
                    color: #495057;
                    font-size: 13px;
                }
                
                .prompt-text {
                    background-color: #2d3748;
                    color: #e2e8f0;
                    border-radius: 4px;
                    padding: 12px;
                    font-size: 11px;
                    line-height: 1.4;
                    max-height: 200px;
                    overflow-y: auto;
                    white-space: pre-wrap;
                    font-family: 'Courier New', monospace;
                }
            `;
            document.head.appendChild(style);
        }
    }

    // 新增：格式化分析结果
    formatAnalysisResult(analysisText) {
        try {
            const analysis = JSON.parse(analysisText);
            
            let formatted = `
                <div class="context-analysis-card">
                    <h5>🎯 对话上下文理解</h5>
                    <div class="content">
                        <div><strong>主要话题:</strong> ${analysis.contextAnalysis?.mainTopic || '未识别'}</div>
                        <div style="margin-top: 6px;"><strong>对话脉络:</strong> ${analysis.contextAnalysis?.conversationFlow || '未识别'}</div>
                        <div style="margin-top: 6px;"><strong>引用消息作用:</strong> ${analysis.contextAnalysis?.quotedMessageRole || '未识别'}</div>
                        <div style="margin-top: 6px;"><strong>参与者立场:</strong> ${analysis.contextAnalysis?.participantStances || '未识别'}</div>
                    </div>
                </div>`;
            
            if (analysis.intentOptions && analysis.intentOptions.length > 0) {
                formatted += '<div class="intent-options">';
                
                analysis.intentOptions.forEach((intent, index) => {
                    const isRecommended = analysis.recommendedIntent && intent.title === analysis.recommendedIntent.title;
                    formatted += `
                        <div class="intent-option ${isRecommended ? 'recommended' : ''}">
                            <div class="intent-title ${isRecommended ? 'recommended' : ''}">
                                ${intent.title}
                                ${isRecommended ? '<span class="recommended-badge">推荐</span>' : ''}
                            </div>
                            <div class="intent-details">
                                <div><strong>适用场景:</strong> ${intent.scenario}</div>
                                <div style="margin-top: 4px;"><strong>预期目标:</strong> ${intent.objective}</div>
                                <div style="margin-top: 4px;"><strong>推荐语气:</strong> ${intent.tone}</div>
                                <div style="margin-top: 4px;"><strong>选择理由:</strong> ${intent.reasoning}</div>
                            </div>
                        </div>`;
                });
                
                formatted += '</div>';
            }
            
            if (analysis.recommendedIntent) {
                formatted += `
                    <div class="context-analysis-card" style="border-left: 4px solid #4caf50;">
                        <h5>✅ 系统推荐意图</h5>
                        <div class="content">
                            <div><strong>${analysis.recommendedIntent.title}</strong></div>
                            <div style="margin-top: 6px; font-style: italic;">${analysis.recommendedIntent.reasoning}</div>
                        </div>
                    </div>`;
            }
            
            return formatted;
            
        } catch (e) {
            console.log('分析结果解析失败，使用原始文本:', e);
            return `<div class="context-analysis-card">
                        <h5>📋 分析结果</h5>
                        <div class="content" style="white-space: pre-wrap; font-family: monospace;">${this.escapeHtml(analysisText)}</div>
                    </div>`;
        }
    }
    
    // 新增：格式化回复结果
    formatReplyResult(replyText) {
        try {
            const replies = JSON.parse(replyText);
            if (replies.replies && Array.isArray(replies.replies)) {
                let formatted = '<div class="reply-options">';
                
                replies.replies.forEach((reply, index) => {
                    const styleIcons = {
                        '简洁直接': '⚡',
                        '专业详细': '📋',
                        '友好协作': '🤝'
                    };
                    
                    const icon = styleIcons[reply.style] || '💬';
                    
                    formatted += `
                        <div class="reply-option">
                            <div class="reply-style">
                                ${icon} ${reply.style}
                            </div>
                            <div class="reply-content">
                                "${reply.content}"
                            </div>
                            <div class="reply-meta">
                                <div class="scenario">📝 <strong>适用场景:</strong> ${reply.scenario}</div>
                                <div class="effect">🎯 <strong>预期效果:</strong> ${reply.expectedEffect}</div>
                            </div>
                        </div>`;
                });
                
                formatted += '</div>';
                return formatted;
            }
            
            return `<div class="context-analysis-card">
                        <h5>💬 回复选项</h5>
                        <div class="content" style="white-space: pre-wrap; font-family: monospace;">${this.escapeHtml(replyText)}</div>
                    </div>`;
                    
        } catch (e) {
            console.log('回复结果解析失败，使用原始文本:', e);
            return `<div class="context-analysis-card">
                        <h5>💬 回复选项</h5>
                        <div class="content" style="white-space: pre-wrap; font-family: monospace;">${this.escapeHtml(replyText)}</div>
                    </div>`;
        }
    }
}

console.log('🚀 ===== popup.js 文件加载完成 =====');

// 初始化弹窗
document.addEventListener('DOMContentLoaded', () => {
    try {
        const popup = new TeamsExtensionPopup();
        window.teamsPopup = popup;
    } catch (error) {
        console.error('❌ 创建 TeamsExtensionPopup 实例时出错:', error);
    }
});

// 如果 DOM 已经加载完成，立即初始化
if (document.readyState !== 'loading') {
    try {
        const popup = new TeamsExtensionPopup();
        window.teamsPopup = popup;
    } catch (error) {
        console.error('❌ 立即初始化失败:', error);
    }
}
