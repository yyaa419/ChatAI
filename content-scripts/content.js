// content.js - 在Teams页面中执行的脚本，负责读取聊天记录
class TeamsChatReader {
    constructor() {
        this.init();
    }

    init() {
        // 监听来自popup的消息
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            console.log('Content script received message:', request);
            
            if (request.action === 'scanChat') {
                this.scanChatMessages()
                    .then(data => {
                        console.log('Scan successful, sending response:', data);
                        sendResponse({ success: true, data: data });
                    })
                    .catch(error => {
                        console.error('Chat scan error:', error);
                        sendResponse({ 
                            success: false, 
                            error: error.message,
                            stack: error.stack,
                            debugInfo: this.getDebugInfo()
                        });
                    });
                
                // 返回true表示异步响应
                return true;
            } else if (request.action === 'getDebugInfo') {
                const debugInfo = this.getDebugInfo();
                console.log('Sending debug info:', debugInfo);
                sendResponse({ success: true, debugInfo: debugInfo });
                return true;
            }
        });

        console.log('Teams Chat Reader content script loaded');
        console.log('Current URL:', window.location.href);
        console.log('Page title:', document.title);
    }

    async scanChatMessages() {
        console.log('🚀 开始扫描Teams聊天记录...');
        
        try {
            // 等待页面加载完成
            console.log('⏳ 等待聊天区域加载...');
            await this.waitForChatArea();
            
            // 获取当前用户信息
            console.log('👤 检测当前用户信息...');
            const currentUser = this.getCurrentUser();
            
            // 显著输出主用户信息
            if (currentUser && currentUser.name) {
                console.log('🎯 ===========================================');
                console.log(`🎯 检测到主用户: ${currentUser.name}`);
                console.log(`🎯 检测方法: ${currentUser.method || 'unknown'}`);
                console.log(`🎯 数据源: ${currentUser.source || 'unknown'}`);
                if (currentUser.confidence) {
                    console.log(`🎯 置信度: ${currentUser.confidence} 条消息`);
                }
                if (currentUser.styleDetails) {
                    console.log(`🎯 样式特征:`, currentUser.styleDetails);
                }
                console.log('🎯 ===========================================');
            } else {
                console.log('⚠️ ===========================================');
                console.log('⚠️ 未能检测到主用户信息');
                console.log('⚠️ ===========================================');
            }
            
            // 获取聊天标题
            console.log('📝 获取聊天标题...');
            const chatTitle = this.getChatTitle();
            console.log('📝 聊天标题:', chatTitle);
            
            // 获取所有聊天消息
            console.log('💬 提取聊天消息...');
            const messages = this.extractMessages(currentUser);
            console.log(`💬 成功提取 ${messages.length} 条消息`);
            
            // 统计主用户消息数量
            const userMessageCount = messages.filter(msg => msg.isCurrentUser).length;
            console.log(`📊 其中主用户消息: ${userMessageCount} 条`);
            
            const result = {
                chatTitle: chatTitle,
                currentUser: currentUser,
                messages: messages,
                extractedAt: new Date().toISOString(),
                url: window.location.href,
                debugInfo: this.getDebugInfo()
            };
            
            console.log('✅ 聊天记录扫描完成!');
            console.log(`✅ 总消息数: ${messages.length}, 主用户消息: ${userMessageCount}`);
            return result;

        } catch (error) {
            console.error('❌ 扫描失败:', error);
            error.debugInfo = this.getDebugInfo();
            throw error;
        }
    }

    async waitForChatArea() {
        console.log('Waiting for chat area to load...');
        
        return new Promise((resolve, reject) => {
            let attempts = 0;
            const maxAttempts = 30; // 最多等待30秒
            
            const checkForChat = () => {
                attempts++;
                console.log(`Attempt ${attempts}/${maxAttempts} - Looking for chat area...`);
                
                // 尝试找到聊天区域的各种可能选择器
                const chatSelectors = [
                    '[data-tid="chat-pane-message"]',
                    '.ui-chat__messagelist',
                    '[role="log"]',
                    '.thread-body',
                    '.ui-chat__item',
                    '.message-body',
                    '.fui-Message',
                    '[data-automation-id="chat-message"]',
                    '[class*="message"]',
                    '[class*="chat-message"]'
                ];
                
                for (const selector of chatSelectors) {
                    const elements = document.querySelectorAll(selector);
                    console.log(`Selector "${selector}" found ${elements.length} elements`);
                    
                    if (elements.length > 0) {
                        console.log(`✓ Found chat area with selector: ${selector}`);
                        resolve(selector);
                        return;
                    }
                }
                
                // 输出调试信息
                if (attempts % 5 === 0) { // 每5次尝试输出一次调试信息
                    console.log('Debug info:', this.getDebugInfo());
                }
                
                if (attempts >= maxAttempts) {
                    const errorMsg = `未找到聊天区域，请确保在聊天页面中。调试信息: ${JSON.stringify(this.getDebugInfo(), null, 2)}`;
                    console.error(errorMsg);
                    reject(new Error(errorMsg));
                    return;
                }
                
                setTimeout(checkForChat, 1000);
            };
            
            checkForChat();
        });
    }

    getCurrentUser() {
        console.log('Detecting current user...');

        // 方法2：从消息容器中检测右对齐的消息（当前用户的消息通常在右侧）
        const userFromMessages = this.detectCurrentUserFromMessages();
        if (userFromMessages) {
            return userFromMessages;
        }

        // 方法3：从页面元信息获取
        const metaUser = this.getCurrentUserFromMeta();
        if (metaUser) {
            return metaUser;
        }

        console.log('Could not detect current user');
        return {
            name: '当前用户',
            source: 'fallback',
            method: 'unknown'
        };
    }

    detectCurrentUserFromMessages() {
        console.log('🔍 正在通过消息对齐方式检测主用户...');
        
        // 查找可能是当前用户消息的元素（通常右对齐或有特殊class）
        const userMessageSelectors = [
            '.fui-ChatMyMessage',
            '[data-is-mine="true"]',
            '.ui-chat__message--mine',
            '.message--own',
            '.chat-message-mine',
            '[class*="MyMessage"]',
            '[class*="own-message"]'
        ];

        for (const selector of userMessageSelectors) {
            const userMessages = document.querySelectorAll(selector);
            if (userMessages.length > 0) {
                console.log(`✅ 通过选择器 "${selector}" 找到 ${userMessages.length} 条用户消息`);
                // 从第一个用户消息中提取发送者名字
                for (const message of userMessages) {
                    const sender = this.extractSender(message);
                    if (sender && sender !== '未知发送者' && sender.length > 1) {
                        console.log(`🎯 检测到主用户:`, sender);
                        return {
                            name: sender,
                            source: selector,
                            method: 'message-class'
                        };
                    }
                }
            }
        }

        // 重点检查CSS样式中的flex-end对齐消息（主要检测方法）
        const allMessages = document.querySelectorAll('[class*="message"], [id*="message"], [data-tid*="message"], div[data-mid]');
        console.log(`🔍 分析 ${allMessages.length} 条消息的样式特征（重点检测flex-end）...`);
        
        const flexEndMessages = [];
        const rightAlignedMessages = [];
        
        for (const message of allMessages) {
            const computedStyle = window.getComputedStyle(message);
            const parentStyle = message.parentElement ? window.getComputedStyle(message.parentElement) : null;
            const parentParentStyle = message.parentElement?.parentElement ? window.getComputedStyle(message.parentElement.parentElement) : null;
            
            // 重点检测flex-end特征（Teams主用户消息的关键特征）
            const hasFlexEnd = 
                computedStyle.alignSelf === 'flex-end' ||
                computedStyle.justifyContent === 'flex-end' ||
                (parentStyle && parentStyle.justifyContent === 'flex-end') ||
                (parentStyle && parentStyle.alignSelf === 'flex-end') ||
                (parentParentStyle && parentParentStyle.justifyContent === 'flex-end') ||
                (parentParentStyle && parentParentStyle.alignSelf === 'flex-end');
            
            // 其他右对齐特征
            const isRightAligned = 
                computedStyle.textAlign === 'right' ||
                computedStyle.flexDirection === 'row-reverse' ||
                (computedStyle.marginLeft && parseInt(computedStyle.marginLeft) > 50) ||
                (computedStyle.float === 'right');
            
            if (hasFlexEnd) {
                const sender = this.extractSender(message);
                if (sender && sender !== '未知发送者' && sender.length > 1) {
                    console.log(`🎯 找到flex-end消息，发送者: ${sender}`);
                    flexEndMessages.push({
                        sender: sender,
                        element: message,
                        styleInfo: {
                            alignSelf: computedStyle.alignSelf,
                            justifyContent: computedStyle.justifyContent,
                            parentJustifyContent: parentStyle?.justifyContent,
                            parentAlignSelf: parentStyle?.alignSelf
                        }
                    });
                }
            } else if (isRightAligned) {
                const sender = this.extractSender(message);
                if (sender && sender !== '未知发送者' && sender.length > 1) {
                    rightAlignedMessages.push({
                        sender: sender,
                        element: message
                    });
                }
            }
        }

        // 优先使用flex-end检测结果
        if (flexEndMessages.length > 0) {
            console.log(`✅ 通过flex-end样式找到 ${flexEndMessages.length} 条主用户消息`);
            
            // 找出最常见的发送者（应该是主用户）
            const senderCounts = {};
            flexEndMessages.forEach(msg => {
                senderCounts[msg.sender] = (senderCounts[msg.sender] || 0) + 1;
            });
            
            const mostFrequentSender = Object.keys(senderCounts).reduce((a, b) => 
                senderCounts[a] > senderCounts[b] ? a : b
            );
            
            console.log(`🎉 通过flex-end样式检测到主用户: ${mostFrequentSender} (出现${senderCounts[mostFrequentSender]}次)`);
            console.log(`📊 样式统计:`, flexEndMessages[0].styleInfo);
            
            return {
                name: mostFrequentSender,
                source: 'flex-end-detection',
                method: 'css-flex-end',
                confidence: senderCounts[mostFrequentSender],
                totalFlexEndMessages: flexEndMessages.length,
                styleDetails: flexEndMessages[0].styleInfo
            };
        }

        // 备用：使用其他右对齐特征
        if (rightAlignedMessages.length > 0) {
            const senderCounts = {};
            rightAlignedMessages.forEach(msg => {
                senderCounts[msg.sender] = (senderCounts[msg.sender] || 0) + 1;
            });
            
            const mostFrequentSender = Object.keys(senderCounts).reduce((a, b) => 
                senderCounts[a] > senderCounts[b] ? a : b
            );
            
            console.log(`⚠️ 通过其他右对齐样式检测到主用户: ${mostFrequentSender}`);
            return {
                name: mostFrequentSender,
                source: 'other-alignment',
                method: 'css-alignment',
                confidence: senderCounts[mostFrequentSender]
            };
        }

        console.log('❌ 未能通过样式检测到主用户');
        return null;
    }

    getCurrentUserFromMeta() {
        // 尝试从页面的meta标签或全局变量中获取用户信息
        const possibleSources = [
            () => window.microsoftTeams?.app?.getContext?.()?.user?.displayName,
            () => window.msteams?.getContext?.()?.user?.displayName,
            () => document.querySelector('meta[name="user-name"]')?.content,
            () => document.querySelector('meta[property="user:name"]')?.content
        ];

        for (const source of possibleSources) {
            try {
                const result = source();
                if (result && typeof result === 'string' && result.trim()) {
                    console.log('Found current user from meta/global:', result.trim());
                    return {
                        name: result.trim(),
                        source: 'meta-global',
                        method: 'api-meta'
                    };
                }
            } catch (error) {
                // 忽略错误，继续尝试下一个方法
            }
        }

        return null;
    }

    getChatTitle() {
        // 从页面标题中提取聊天标题
        const pageTitle = document.title;
        if (pageTitle && pageTitle.includes(' | ')) {
            // 格式通常是 "Chat | 聊天名称 | Microsoft Teams"
            const parts = pageTitle.split(' | ');
            if (parts.length >= 2) {
                return parts[1].trim();
            }
        }

        // 尝试获取聊天标题的多种选择器
        const titleSelectors = [
            '[data-tid="chat-header-title"]',
            '.ui-chat__header__title',
            '.thread-header-title',
            'h1[role="heading"]',
            '.calling-title',
            '.chat-title',
            '[aria-label*="conversation"]',
            '[data-automation-id="chat-title"]'
        ];

        for (const selector of titleSelectors) {
            const element = document.querySelector(selector);
            if (element && element.textContent.trim()) {
                return element.textContent.trim();
            }
        }

        // 从页面标题中提取（如果包含聊天信息）
        if (pageTitle && !pageTitle.includes('Microsoft Teams')) {
            return pageTitle;
        }

        return '未知聊天';
    }

    extractMessages(currentUser = null) {
        const messages = [];
        
        // Teams聊天消息的可能选择器
        const messageSelectors = [
            '[data-tid="chat-pane-message"]',
            '.ui-chat__item',
            '.message-body-content',
            '.ui-chat__message',
            '[role="listitem"]'
        ];

        let messageElements = [];
        
        // 找到消息容器
        for (const selector of messageSelectors) {
            messageElements = document.querySelectorAll(selector);
            if (messageElements.length > 0) {
                console.log(`Found ${messageElements.length} messages with selector: ${selector}`);
                break;
            }
        }

        if (messageElements.length === 0) {
            throw new Error('未找到聊天消息');
        }

        // 提取每条消息的信息
        messageElements.forEach((element, index) => {
            try {
                const message = this.extractMessageData(element, index, currentUser);
                if (message) {
                    messages.push(message);
                }
            } catch (error) {
                console.warn(`Error extracting message ${index}:`, error);
            }
        });

        return messages;
    }

    extractMessageData(messageElement, index, currentUser = null) {
        // 获取发送者信息
        const sender = this.extractSender(messageElement);
        
        // 获取消息内容
        const content = this.extractContent(messageElement);
        
        // 获取时间戳
        const timestamp = this.extractTimestamp(messageElement);
        
        // 获取消息类型
        const messageType = this.extractMessageType(messageElement);

        // 判断是否是当前用户的消息
        const isCurrentUser = this.isCurrentUserMessage(messageElement, sender, currentUser);

        if (!content && !sender) {
            return null; // 跳过空消息
        }

        return {
            index: index,
            sender: sender,
            content: content,
            timestamp: timestamp,
            messageType: messageType,
            isCurrentUser: isCurrentUser,
            rawHTML: messageElement.outerHTML.substring(0, 500) // 保留部分原始HTML用于调试
        };
    }

    isCurrentUserMessage(messageElement, sender, currentUser) {
        // 方法1：比较发送者名字（最准确）
        if (currentUser && currentUser.name && sender) {
            if (sender === currentUser.name) {
                return true;
            }
            // 模糊匹配（去除空格、大小写）
            const normalizedSender = sender.toLowerCase().replace(/\s+/g, '');
            const normalizedCurrentUser = currentUser.name.toLowerCase().replace(/\s+/g, '');
            if (normalizedSender === normalizedCurrentUser) {
                return true;
            }
        }

        // 方法2：重点检查flex-end样式特征（Teams主用户消息关键特征）
        const computedStyle = window.getComputedStyle(messageElement);
        const parentStyle = messageElement.parentElement ? window.getComputedStyle(messageElement.parentElement) : null;
        const parentParentStyle = messageElement.parentElement?.parentElement ? window.getComputedStyle(messageElement.parentElement.parentElement) : null;
        
        // 检测flex-end特征（主要判断依据）
        const hasFlexEnd = 
            computedStyle.alignSelf === 'flex-end' ||
            computedStyle.justifyContent === 'flex-end' ||
            (parentStyle && parentStyle.justifyContent === 'flex-end') ||
            (parentStyle && parentStyle.alignSelf === 'flex-end') ||
            (parentParentStyle && parentParentStyle.justifyContent === 'flex-end') ||
            (parentParentStyle && parentParentStyle.alignSelf === 'flex-end');
        
        if (hasFlexEnd) {
            return true;
        }

        // 方法3：检查消息元素的CSS类和样式
        const classList = messageElement.classList;
        const classString = messageElement.className;
        
        // 检查是否有表示当前用户消息的类名
        const userMessageIndicators = [
            'fui-ChatMyMessage',
            'mine', 'my-message', 'own-message',
            'user-message', 'current-user',
            'right-align', 'message--own'
        ];
        
        for (const indicator of userMessageIndicators) {
            if (classList.contains(indicator) || classString.includes(indicator)) {
                return true;
            }
        }

        // 方法4：检查data属性
        if (messageElement.dataset.isMine === 'true' || 
            messageElement.dataset.fromCurrentUser === 'true' ||
            messageElement.dataset.own === 'true') {
            return true;
        }

        // 方法5：检查其他样式特征（备用）
        const textAlign = computedStyle.textAlign;
        const flexDirection = computedStyle.flexDirection;
        const marginLeft = computedStyle.marginLeft;
        
        // 检测其他右对齐特征
        if (textAlign === 'right' || 
            flexDirection === 'row-reverse' ||
            (marginLeft && parseInt(marginLeft) > 50)) {
            return true;
        }

        // 方法6：检查父容器的特征
        const parentElement = messageElement.parentElement;
        if (parentElement) {
            const parentClass = parentElement.className;
            if (parentClass.includes('my-message') || 
                parentClass.includes('current-user') ||
                parentClass.includes('right-align')) {
                return true;
            }
        }

        return false;
    }

    extractSender(element) {
        // 方法1：在消息元素内查找 data-tid="message-author-name"
        let authorElement = element.querySelector('[data-tid="message-author-name"]');
        if (authorElement && authorElement.textContent.trim()) {
            return authorElement.textContent.trim();
        }

        // 方法2：在父容器中查找（发送者通常在外层）
        const parentContainer = element.closest('.fui-Flex') || 
                               element.closest('.fui-unstable-ChatItem') || 
                               element.parentElement;
        
        if (parentContainer) {
            authorElement = parentContainer.querySelector('[data-tid="message-author-name"]');
            if (authorElement && authorElement.textContent.trim()) {
                return authorElement.textContent.trim();
            }
        }

        // 方法3：查找所有可能的发送者选择器
        const senderSelectors = [
            '.fui-ChatMyMessage__author span',
            '.fui-StyledText',
            '[id^="author-"]',
            'span[dir="auto"]',
            '.ui-chat__message__author',
            '.message-author'
        ];

        for (const selector of senderSelectors) {
            const candidates = element.querySelectorAll(selector);
            for (const candidate of candidates) {
                const text = candidate.textContent.trim();
                // 验证：发送者名字应该较短且只包含字母、中文、空格
                if (text && 
                    text.length > 2 && 
                    text.length < 50 && 
                    text.match(/^[A-Za-z\u4e00-\u9fa5\s]+$/)) {
                    return text;
                }
            }
        }

        // 方法4：从 role="heading" 元素中提取（作为最后的备用）
        const headingElement = element.querySelector('[role="heading"]');
        if (headingElement && headingElement.textContent) {
            const fullText = headingElement.textContent.trim();
            // 格式通常是 "消息内容 by 发送者姓名"
            const byMatch = fullText.match(/\s+by\s+(.+)$/);
            if (byMatch) {
                return byMatch[1].trim();
            }
        }

        return '未知发送者';
    }

    extractContent(element) {
        // 方法1：从 id="content-*" 的div中提取内容（最准确的方法）
        const contentElement = element.querySelector('[id^="content-"]');
        if (contentElement) {
            // 首先尝试获取所有p标签的文本内容
            const paragraphs = contentElement.querySelectorAll('p');
            if (paragraphs.length > 0) {
                const content = Array.from(paragraphs).map(p => p.textContent.trim()).join('\n');
                if (content) {
                    return content;
                }
            }
            
            // 如果p标签为空，尝试获取整个content元素的文本
            const directContent = contentElement.textContent.trim();
            if (directContent) {
                return directContent;
            }
            
           
        }

        // 方法2：尝试其他可能的内容选择器
        const contentSelectors = [
            '[data-tid="message-body-content"]',
            '.ui-chat__message__content',
            '.message-content',
            '.ui-chat__messagecontent__text',
            'p'
        ];

        for (const selector of contentSelectors) {
            const contentElement = element.querySelector(selector);
            if (contentElement) {
                const text = contentElement.textContent.trim();
                if (text) {
                    return this.cleanMessageContent(text);
                }
                
                
            }
        }

        // 方法3：从 role="heading" 元素中提取内容（备用方法）
        const headingElement = element.querySelector('[role="heading"]');
        if (headingElement && headingElement.textContent) {
            const fullText = headingElement.textContent.trim();
            // 移除 " by 发送者姓名" 部分，只保留消息内容
            const content = fullText.replace(/\s+by\s+.+$/, '').trim();
            if (content) {
                return content;
            }
        }

        // 方法4：如果所有方法都失败，检查是否是特殊消息类型
        const messageType = this.extractMessageType(element);
        if (messageType === 'image') {
            return '[图片]';
        } else if (messageType === 'file') {
            return '[文件]';
        } else if (messageType === 'call') {
            return '[通话]';
        }

        return '';
    }

    extractTimestamp(element) {
        // 方法1：从 time 元素提取（最准确的方法）
        const timeElement = element.querySelector('time');
        if (timeElement) {
            // 优先使用 datetime 属性
            const datetime = timeElement.getAttribute('datetime');
            if (datetime) {
                try {
                    const date = new Date(datetime);
                    return date.toLocaleString();
                } catch (e) {
                    console.log('Failed to parse datetime:', datetime);
                }
            }
            
            // 使用 title 属性
            const title = timeElement.getAttribute('title');
            if (title) {
                return title;
            }
            
          
            // 使用文本内容
            const textContent = timeElement.textContent.trim();
            if (textContent) {
                return textContent;
            }
        }

        // 方法2：尝试其他时间戳选择器
        const timestampSelectors = [
            '[data-tid="message-timestamp"]',
            '.ui-chat__message__timestamp',
            '.message-timestamp',
            '[title*="时间"]',
            '[aria-label*="时间"]',
            '[data-automation-id="timestamp"]',
            '[aria-label*="Timestamp"]',
            '[aria-label*="timestamp"]',
            '[id^="timestamp-"]'
        ];

        for (const selector of timestampSelectors) {
            const timestampElement = element.querySelector(selector);
            if (timestampElement) {
                const timestamp = timestampElement.textContent.trim() || 
                               timestampElement.getAttribute('datetime') ||
                               timestampElement.getAttribute('title') ||
                               timestampElement.getAttribute('aria-label');
                if (timestamp) {
                    return timestamp;
                }
            }
        }

        // 方法3：从data-mid属性中提取时间戳
        const mid = element.getAttribute('data-mid');
        if (mid) {
            try {
                const timestamp = parseInt(mid);
                if (timestamp > 1000000000000) { // 确保是13位时间戳
                    const date = new Date(timestamp);
                    return date.toLocaleString();
                }
            } catch (e) {
                console.log('Failed to parse timestamp from data-mid:', mid);
            }
        }

        return '未知时间';
    }

    extractMessageType(element) {
        // 检测消息类型
        if (element.querySelector('[data-tid*="file"]') || element.querySelector('.file-attachment')) {
            return 'file';
        }
        if (element.querySelector('img') && !element.querySelector('[data-tid*="emoji"]')) {
            return 'image';
        }
        if (element.querySelector('[data-tid*="reaction"]')) {
            return 'reaction';
        }
        if (element.querySelector('[data-tid*="call"]')) {
            return 'call';
        }
        
        return 'text';
    }

    cleanMessageContent(text) {
        if (!text) return '';
        
        return text
            .trim()
            .replace(/\s+/g, ' ') // 合并多个空格
            .replace(/^\d{1,2}:\d{2}\s*/, '') // 移除开头的时间格式 (如 "10:30")
            .replace(/^[A-Za-z\u4e00-\u9fa5\s]+\d{1,2}:\d{2}\s*/, '') // 移除 "姓名 时间" 格式
            .replace(/\s+by\s+[A-Za-z\u4e00-\u9fa5\s]+$/, '') // 移除结尾的 " by 姓名" 格式
            .trim();
    }

    getDebugInfo() {
        const selectors = {
            messageSelectors: [
                '[data-tid="chat-pane-message"]',
                '.ui-chat__item',
                '.message-body-content',
                '.ui-chat__message',
                '[role="listitem"]',
                '.fui-Message',
                '[data-automation-id="chat-message"]'
            ],
            titleSelectors: [
                '[data-tid="chat-header-title"]',
                '.ui-chat__header__title',
                '.thread-header-title',
                'h1[role="heading"]',
                '.calling-title',
                '.chat-title'
            ],
            contentSelectors: [
                '[role="heading"]',
                '.fui-Primitive',
                '[data-tid="message-body-content"]',
                '.ui-chat__message__content'
            ]
        };

        const debugInfo = {
            url: window.location.href,
            title: document.title,
            readyState: document.readyState,
            foundElements: {},
            teamsVersion: this.detectTeamsVersion(),
            pageStructure: this.analyzePageStructure(),
            sampleContent: this.getSampleMessageContent()
        };

        // 检查各种选择器是否能找到元素
        Object.keys(selectors).forEach(selectorType => {
            selectors[selectorType].forEach(selector => {
                const elements = document.querySelectorAll(selector);
                debugInfo.foundElements[selector] = elements.length;
            });
        });

        return debugInfo;
    }

    detectTeamsVersion() {
        // 尝试检测Teams版本或界面类型
        if (document.querySelector('[data-automation-id]')) {
            return 'new-teams';
        } else if (document.querySelector('[data-tid]')) {
            return 'classic-teams';
        } else {
            return 'unknown';
        }
    }

    analyzePageStructure() {
        const structure = {
            hasDataTid: !!document.querySelector('[data-tid]'),
            hasDataAutomation: !!document.querySelector('[data-automation-id]'),
            hasRoleLog: !!document.querySelector('[role="log"]'),
            hasMessageElements: !!document.querySelector('[class*="message"]'),
            hasChatElements: !!document.querySelector('[class*="chat"]'),
            bodyClasses: document.body.className,
            mainContainers: []
        };

        // 分析主要容器
        const containers = document.querySelectorAll('div[class*="chat"], div[class*="conversation"], div[class*="message"], main, [role="main"]');
        containers.forEach((container, index) => {
            if (index < 5) { // 只记录前5个
                structure.mainContainers.push({
                    tagName: container.tagName,
                    className: container.className,
                    id: container.id,
                    childCount: container.children.length
                });
            }
        });

        return structure;
    }

    getSampleMessageContent() {
        // 获取前几条消息的示例内容用于调试
        const messageElements = document.querySelectorAll('[data-tid="chat-pane-message"]');
        const samples = [];
        
        for (let i = 0; i < Math.min(3, messageElements.length); i++) {
            const element = messageElements[i];
            const sample = {
                outerHTML: element.outerHTML.substring(0, 300) + '...',
                textContent: element.textContent.substring(0, 100),
                hasRoleHeading: !!element.querySelector('[role="heading"]'),
                roleHeadingContent: element.querySelector('[role="heading"]')?.textContent || 'none',
                dataMid: element.getAttribute('data-mid'),
                childrenCount: element.children.length
            };
            samples.push(sample);
        }
        
        return samples;
    }
}

// 初始化聊天读取器
const teamsChatReader = new TeamsChatReader();
