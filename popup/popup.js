// popup.js - 处理扩展弹窗的用户交互
class TeamsExtensionPopup {
    constructor() {
        this.chatData = null;
        
        // 使用本地配置文件中的Azure OpenAI配置
        this.azureConfig = window.azureConfig;
        
        this.init();
    }

    init() {
        // 绑定事件监听器
        document.getElementById('testApiBtn').addEventListener('click', () => this.testApiConnection());
        document.getElementById('scanChatBtn').addEventListener('click', () => this.scanChat());
        document.getElementById('exportBtn').addEventListener('click', () => this.exportData());
        document.getElementById('generateReplyBtn').addEventListener('click', () => this.startRoleSelection());
        document.getElementById('copyReplyBtn').addEventListener('click', () => this.copyReplyToClipboard());
        document.getElementById('clearReplyBtn').addEventListener('click', () => this.clearReply());
        document.getElementById('debugBtn').addEventListener('click', () => this.showDebugInfo());
        
        // 新增：角色和意图选择相关事件监听器
        document.getElementById('continueWithRoleBtn').addEventListener('click', () => this.analyzeIntent());
        document.getElementById('generateWithIntentBtn').addEventListener('click', () => this.generateReplyWithIntent());
        
        // 角色选择点击事件（动态绑定）
        this.setupRoleSelection();
        
        // 检查当前标签页是否为Teams
        this.checkTeamsPage();
    }

    async testApiConnection() {
        const testBtn = document.getElementById('testApiBtn');
        const originalText = testBtn.textContent;
        
        try {
            testBtn.disabled = true;
            testBtn.textContent = '测试中...';
            this.showStatus('正在测试API连接...', 'info');

            // 发送一个简单的测试请求
            const testPrompt = '请回复"连接成功"';
            const config = this.azureConfig;
            
            // 构建Azure OpenAI的API URL
            const url = `${config.endpoint}/openai/deployments/${config.deployment}/chat/completions?api-version=${config.apiVersion}`;

            console.log('🔧 测试API配置:');
            console.log('📍 端点:', config.endpoint);
            console.log('🚀 部署:', config.deployment);
            console.log('📅 API版本:', config.apiVersion);
            console.log('🔗 完整URL:', url);

            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'api-key': config.apiKey
                },
                body: JSON.stringify({
                    messages: [
                        {
                            role: 'user',
                            content: testPrompt
                        }
                    ],
                    max_tokens: 50,
                    temperature: 0.1
                })
            });

            console.log('📡 API响应状态:', response.status);
            console.log('📡 API响应头:', Object.fromEntries(response.headers.entries()));

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                console.error('❌ API错误详情:', errorData);
                
                let errorMessage = `API连接失败 (${response.status})`;
                if (response.status === 401) {
                    errorMessage = '❌ API密钥无效或已过期';
                } else if (response.status === 404) {
                    errorMessage = '❌ API端点或部署名称不正确';
                } else if (response.status === 429) {
                    errorMessage = '❌ API请求频率过高，请稍后重试';
                } else if (errorData.error?.message) {
                    errorMessage = `❌ ${errorData.error.message}`;
                }
                
                throw new Error(errorMessage);
            }

            const data = await response.json();
            console.log('✅ API响应数据:', data);
            
            if (!data.choices || !data.choices[0] || !data.choices[0].message) {
                throw new Error('API响应格式异常');
            }

            const reply = data.choices[0].message.content.trim();
            console.log('💬 AI回复:', reply);
            
            this.showStatus(`✅ API连接成功! AI回复: "${reply}"`, 'success');

        } catch (error) {
            console.error('❌ API测试失败:', error);
            this.showStatus(error.message || 'API连接测试失败', 'error');
        } finally {
            testBtn.disabled = false;
            testBtn.textContent = originalText;
        }
    }

    async checkTeamsPage() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            
            if (!tab.url.includes('teams.microsoft.com')) {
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
            scanBtn.textContent = '扫描中...';
            this.showStatus('正在扫描聊天记录...', 'info');

            const result = await this.performScan();
            
            if (result.success) {
                this.chatData = result.data;
                this.updateUI(result.data);
                exportBtn.disabled = false;
                this.showStatus(`成功读取 ${result.data.messages.length} 条消息`, 'success');
            } else {
                throw new Error(result.error || '扫描失败');
            }

        } catch (error) {
            console.error('Scan error:', error);
            this.showStatus(this.getErrorMessage(error), 'error');
        } finally {
            scanBtn.disabled = false;
            scanBtn.textContent = 'Scan Current Chat';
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
            
            // 启用生成回复策略按钮（Azure OpenAI始终可用）
            generateReplyBtn.disabled = false;
        }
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
            generateBtn.textContent = '扫描中...';
            this.showStatus('正在扫描聊天记录...', 'info');

            // 首先自动扫描聊天记录
            const scanResult = await this.performScan();
            
            // 检查是否成功获取到聊天数据
            if (!scanResult.success) {
                this.showStatus('扫描失败: ' + (scanResult.error || '未知错误'), 'error');
                return;
            }
            
            this.chatData = scanResult.data;
            this.updateUI(scanResult.data);
            
            if (!this.chatData || !this.chatData.messages || this.chatData.messages.length === 0) {
                this.showStatus('未找到聊天记录，请确保在Teams聊天页面中使用', 'error');
                return;
            }

            // 显示角色选择界面
            generateBtn.textContent = '选择角色...';
            this.showStatus('请选择您在此对话中的角色', 'info');
            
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
            
        } catch (error) {
            console.error('Error starting role selection:', error);
            this.showStatus('启动角色选择失败: ' + error.message, 'error');
        } finally {
            generateBtn.disabled = false;
            generateBtn.textContent = '分析意图并生成回复';
        }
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
        
       
        return `你是一个专业的聊天回复助手。请分析以下Teams聊天记录，站在我的角度识别回复意图。


用户角色设定：
- 我是: Yan Yan
- 我的沟通风格：${roleContext.style}

聊天记录分析：
${chatText}

【分析要求】
请从我的视角分析：
1. 其他人在对话中的核心问题和期待？
2. 我需要回应的关键信息点
3. 我历史发言的语气和风格特点
4. 我当前最适合的回复方向

请返回3-4个我的回复意图选项，JSON格式：
{
  "intents": [
    {
      "title": "简洁的回复意图",
      "description": "我要如何回应（第一人称描述）",
      "scenario": "我在什么情况下选择这种回复"
    }
  ]
}

【重要原则】
- 所有意图都是我的回复选择
- 考虑我的角色身份特点
- 意图要实用且符合当前对话语境`;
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
            
            optionDiv.innerHTML = `
                <div class="intent-title">${intent.title}</div>
                <div class="intent-description">${intent.description}</div>
                <div class="intent-description" style="font-style: italic; margin-top: 2px;">场景: ${intent.scenario}</div>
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
- 场景：${intent.scenario}`;

        // 如果是自定义意图，添加额外的背景信息
        if (this.isCustomIntent && intent.customContext) {
            intentSection += `
- 补充背景：${intent.customContext}`;
        }
        
        return `你是专业的回复生成助手。请基于以下信息，为我（主用户）生成回复建议。

【我的角色信息】
角色：${roleContext.name}
职责：${roleContext.responsibility}
沟通风格：${roleContext.style}${userContext ? `\n【主用户身份】${userContext.replace('\n当前用户：', '')}` : ''}

【对话记录】
${chatText}
${intentSection}

【生成要求】
请为我生成2-3个回复选项，要求：

✅ 回复内容特点：
- 站在我的立场回应其他人
- 体现我作为${roleContext.name}的身份
- 直接回应对话中的核心问题
- 语言自然、符合我的历史发言风格

✅ 回复格式：
- 用【选项1】【选项2】【选项3】标记
- 每个选项提供不同的语气或角度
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

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'api-key': config.apiKey
            },
            body: JSON.stringify({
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
                max_tokens: 1000,
                temperature: 0.7
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            // 提供更友好的错误信息
            if (response.status === 401) {
                throw new Error('API密钥验证失败，请检查配置');
            } else if (response.status === 404) {
                throw new Error('AI服务端点未找到，请检查配置');
            } else {
                throw new Error(`AI服务暂时不可用 (${response.status})，请稍后重试`);
            }
        }

        const data = await response.json();
        
        if (!data.choices || !data.choices[0] || !data.choices[0].message) {
            throw new Error('AI服务响应异常，请重试');
        }

        return data.choices[0].message.content.trim();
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
}

// 初始化弹窗
document.addEventListener('DOMContentLoaded', () => {
    new TeamsExtensionPopup();
});
