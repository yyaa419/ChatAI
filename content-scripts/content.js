// content.js - 在Teams页面中执行的脚本，负责读取聊天记录
class TeamsChatReader {
    constructor() {
        this.init();
    }

    init() {
        // 监听来自popup的消息
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            console.log('📨 [Content Script] 收到消息:', request);
            
            // 🔍 诊断：添加 ping 响应
            if (request.action === 'ping') {
                console.log('🏓 [Content Script] 响应 ping');
                sendResponse({ success: true, message: 'Content script is alive!' });
                return true;
            }
            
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
            } else if (request.action === 'autoClickAndScan') {
                // 新增：自动点击并扫描功能
                this.autoClickAndScan(request.options)
                    .then(data => {
                        console.log('Auto-click and scan successful:', data);
                        sendResponse({ success: true, data: data });
                    })
                    .catch(error => {
                        console.error('Auto-click and scan error:', error);
                        sendResponse({ 
                            success: false, 
                            error: error.message,
                            stack: error.stack,
                            debugInfo: this.getDebugInfo()
                        });
                    });
                return true;
            } else if (request.action === 'scrollToLoadMore') {
                // 新增：滚动加载更多消息
                this.scrollToLoadMoreMessages(request.options)
                    .then(result => {
                        sendResponse({ success: true, result: result });
                    })
                    .catch(error => {
                        console.error('Scroll to load more error:', error);
                        sendResponse({ success: false, error: error.message });
                    });
                return true;
            } else if (request.action === 'findQuotedMessage') {
                // 新增：查找引用消息
                try {
                    const result = this.findQuotedMessageInChat();
                    sendResponse({ success: true, data: result });
                } catch (error) {
                    console.error('Find quoted message error:', error);
                    sendResponse({ success: false, error: error.message });
                }
                return true;
            }
        });

        console.log('✅ ========================================');
        console.log('✅ Teams Chat Reader content script 已加载');
        console.log('✅ 当前 URL:', window.location.href);
        console.log('✅ 页面标题:', document.title);
        console.log('✅ 时间戳:', new Date().toISOString());
        console.log('✅ ========================================');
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
            
            // 提取所有参与者信息
            console.log('👥 分析参与者信息...');
            const participants = this.extractParticipants(messages, currentUser);
            console.log(`👥 识别到 ${participants.length} 位参与者:`, participants.map(p => p.name));
            
            const result = {
                chatTitle: chatTitle,
                currentUser: currentUser,
                messages: messages,
                participants: participants,
                extractedAt: new Date().toISOString(),
                url: window.location.href,
                debugInfo: this.getDebugInfo()
            };
            
            console.log('✅ 聊天记录扫描完成!');
            console.log(`✅ 总消息数: ${messages.length}, 主用户消息: ${userMessageCount}, 参与者: ${participants.length}位`);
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
        console.log('🎯 通过头像检测当前用户...');
        
        // 专门从头像元素获取用户信息，优先检查最准确的选择器
        const avatarSelectors = [
            '[data-tid="me-control-avatar"]',           // Teams用户控制头像 - 最优先
            '[data-tid="topbar-avatar"]',               // 顶栏头像
            '[data-tid="app-bar-user-button"]',         // 应用栏用户按钮
            '[data-tid="user-button"]',                 // 用户按钮
            '.fui-Avatar[aria-label]',                  // Fluent UI头像（带aria-label）
            '.ui-avatar[title]',                        // UI头像（带title）
            'button[aria-label*="profile"]',            // 包含profile的按钮
            'button[title*="profile"]',                 // 包含profile标题的按钮
            'img[alt*="profile"]',                      // 头像图片
            '[class*="avatar"][aria-label]',            // 任何包含avatar类名且有aria-label的元素
            '[class*="Avatar"][aria-label]',            // 任何包含Avatar类名且有aria-label的元素
            '[role="button"][aria-label*="头像"]',       // 中文头像按钮
            '[role="button"][title*="头像"]'            // 中文头像标题按钮
        ];
        
        // 直接使用头像选择器（移除"Profile of"通用搜索以提高效率）
        for (const selector of avatarSelectors) {
            console.log(`🔍 尝试选择器: ${selector}`);
            const element = document.querySelector(selector);
            
            if (element) {
                console.log(`✅ 找到头像元素:`, element);
                console.log(`� 元素详情: class="${element.className}", id="${element.id}"`);
                
                // 尝试从aria-label获取用户名
                const ariaLabel = element.getAttribute('aria-label');
                if (ariaLabel) {
                    console.log(`📝 aria-label: "${ariaLabel}"`);
                    const name = this.extractNameFromAvatarLabel(ariaLabel);
                    if (name) {
                        console.log(`🎯 从aria-label中提取到用户名: "${name}"`);
                        return {
                            name: name,
                            source: selector,
                            method: 'avatar-aria-label',
                            rawLabel: ariaLabel
                        };
                    }
                }
                
                // 尝试从title属性获取用户名
                const title = element.getAttribute('title');
                if (title) {
                    console.log(`📝 title: "${title}"`);
                    const name = this.extractNameFromAvatarLabel(title);
                    if (name) {
                        console.log(`🎯 从title中提取到用户名: "${name}"`);
                        return {
                            name: name,
                            source: selector,
                            method: 'avatar-title',
                            rawLabel: title
                        };
                    }
                }
                
                // 尝试从alt属性获取用户名（针对img标签）
                const alt = element.getAttribute('alt');
                if (alt) {
                    console.log(`📝 alt: "${alt}"`);
                    const name = this.extractNameFromAvatarLabel(alt);
                    if (name) {
                        console.log(`🎯 从alt中提取到用户名: "${name}"`);
                        return {
                            name: name,
                            source: selector,
                            method: 'avatar-alt',
                            rawLabel: alt
                        };
                    }
                }
                
                // 尝试从元素的textContent获取
                const textContent = element.textContent?.trim();
                if (textContent && textContent.length > 1 && textContent.length < 50) {
                    // 过滤掉一些明显不是名字的文本
                    if (!textContent.toLowerCase().includes('menu') && 
                        !textContent.toLowerCase().includes('button') &&
                        !textContent.toLowerCase().includes('菜单') &&
                        !textContent.toLowerCase().includes('按钮')) {
                        console.log(`🎯 从textContent中提取到用户名: "${textContent}"`);
                        return {
                            name: textContent,
                            source: selector,
                            method: 'avatar-text',
                            rawLabel: textContent
                        };
                    }
                }
                
                // 如果找到元素但无法提取名字，记录调试信息
                console.log(`⚠️ 找到头像元素但无法提取用户名:`, {
                    selector,
                    ariaLabel,
                    title,
                    alt,
                    textContent,
                    innerHTML: element.innerHTML.substring(0, 200)
                });
            } else {
                console.log(`❌ 未找到选择器: ${selector}`);
            }
        }

        console.log('⚠️ 未能通过头像检测到用户信息，使用默认值');
        return {
            name: '当前用户',
            source: 'fallback',
            method: 'unknown'
        };
    }

    // 从头像相关的标签文本中提取用户名的辅助方法
    extractNameFromAvatarLabel(labelText) {
        if (!labelText || typeof labelText !== 'string') {
            return null;
        }
        
        console.log(`🔍 解析头像标签: "${labelText}"`);
        
        // 清理文本
        let text = labelText.trim();
        
        // 常见的头像标签格式匹配规则
        const patterns = [
            // "Profile picture of 张三" 或 "头像 张三"
            /(?:profile picture of|头像|avatar of|picture of)\s+(.+?)(?:\.|$)/i,
            
            // "张三 (在线)" 或 "张三（可用）" 等带状态的格式
            /^(.+?)\s*[（(].*[）)]$/,
            
            // "张三, 状态" 等逗号分隔的格式
            /^(.+?),\s*.+$/,
            
            // "profile: 张三" 或 "用户: 张三"
            /(?:profile|用户|user)[:：]\s*(.+)/i,
            
            // "张三 profile" 等后缀格式
            /^(.+?)\s+(?:profile|头像|avatar)$/i,
            
            // 最后尝试：如果没有特殊格式，且不包含明显的非名字关键词，直接使用
            // 但要排除一些明显的UI文本
            /^([^<>\[\]{}|\\\/\n\r\t]+)$/
        ];
        
        for (let i = 0; i < patterns.length; i++) {
            const pattern = patterns[i];
            const match = text.match(pattern);
            
            if (match) {
                let name = match[1] ? match[1].trim() : text.trim();
                
                // 最后一个模式需要额外验证
                if (i === patterns.length - 1) {
                    // 排除明显的UI文本和无意义字符串
                    const invalidTexts = [
                        'menu', 'button', 'click', 'open', 'close', 'settings',
                        '菜单', '按钮', '设置', '打开', '关闭', '点击',
                        'profile', 'avatar', 'picture', 'image', 'photo',
                        'status', 'online', 'offline', 'available', 'busy',
                        '在线', '离线', '可用', '忙碌', '状态',
                        'undefined', 'null', 'error', '错误'
                    ];
                    
                    const lowerName = name.toLowerCase();
                    if (invalidTexts.some(invalid => lowerName.includes(invalid))) {
                        console.log(`❌ 过滤掉无效文本: "${name}"`);
                        continue;
                    }
                    
                    // 检查长度合理性
                    if (name.length < 1 || name.length > 30) {
                        console.log(`❌ 名字长度不合理: "${name}" (长度: ${name.length})`);
                        continue;
                    }
                }
                
                console.log(`✅ 模式 ${i + 1} 匹配成功: "${name}"`);
                return name;
            }
        }
        
        console.log(`❌ 所有模式都不匹配: "${labelText}"`);
        return null;
    }

    // detectCurrentUserFromMessages() {
    //     console.log('🔍 正在通过消息对齐方式检测主用户...');
        
    //     // 查找可能是当前用户消息的元素（通常右对齐或有特殊class）
    //     const userMessageSelectors = [
    //         '.fui-ChatMyMessage',
    //         '[data-is-mine="true"]',
    //         '.ui-chat__message--mine',
    //         '.message--own',
    //         '.chat-message-mine',
    //         '[class*="MyMessage"]',
    //         '[class*="own-message"]'
    //     ];

    //     for (const selector of userMessageSelectors) {
    //         const userMessages = document.querySelectorAll(selector);
    //         if (userMessages.length > 0) {
    //             console.log(`✅ 通过选择器 "${selector}" 找到 ${userMessages.length} 条用户消息`);
    //             // 从第一个用户消息中提取发送者名字
    //             for (const message of userMessages) {
    //                 const sender = this.extractSender(message);
    //                 if (sender && sender !== '未知发送者' && sender.length > 1) {
    //                     console.log(`🎯 检测到主用户:`, sender);
    //                     return {
    //                         name: sender,
    //                         source: selector,
    //                         method: 'message-class'
    //                     };
    //                 }
    //             }
    //         }
    //     }

    //     // 重点检查CSS样式中的flex-end对齐消息（主要检测方法）
    //     const allMessages = document.querySelectorAll('[class*="message"], [id*="message"], [data-tid*="message"], div[data-mid]');
    //     console.log(`🔍 分析 ${allMessages.length} 条消息的样式特征（重点检测flex-end）...`);
        
    //     const flexEndMessages = [];
    //     const rightAlignedMessages = [];
        
    //     for (const message of allMessages) {
    //         const computedStyle = window.getComputedStyle(message);
    //         const parentStyle = message.parentElement ? window.getComputedStyle(message.parentElement) : null;
    //         const parentParentStyle = message.parentElement?.parentElement ? window.getComputedStyle(message.parentElement.parentElement) : null;
            
    //         // 重点检测flex-end特征（Teams主用户消息的关键特征）
    //         const hasFlexEnd = 
    //             computedStyle.alignSelf === 'flex-end' ||
    //             computedStyle.justifyContent === 'flex-end' ||
    //             (parentStyle && parentStyle.justifyContent === 'flex-end') ||
    //             (parentStyle && parentStyle.alignSelf === 'flex-end') ||
    //             (parentParentStyle && parentParentStyle.justifyContent === 'flex-end') ||
    //             (parentParentStyle && parentParentStyle.alignSelf === 'flex-end');
            
    //         // 其他右对齐特征
    //         const isRightAligned = 
    //             computedStyle.textAlign === 'right' ||
    //             computedStyle.flexDirection === 'row-reverse' ||
    //             (computedStyle.marginLeft && parseInt(computedStyle.marginLeft) > 50) ||
    //             (computedStyle.float === 'right');
            
    //         if (hasFlexEnd) {
    //             const sender = this.extractSender(message);
    //             if (sender && sender !== '未知发送者' && sender.length > 1) {
    //                 console.log(`🎯 找到flex-end消息，发送者: ${sender}`);
    //                 flexEndMessages.push({
    //                     sender: sender,
    //                     element: message,
    //                     styleInfo: {
    //                         alignSelf: computedStyle.alignSelf,
    //                         justifyContent: computedStyle.justifyContent,
    //                         parentJustifyContent: parentStyle?.justifyContent,
    //                         parentAlignSelf: parentStyle?.alignSelf
    //                     }
    //                 });
    //             }
    //         } else if (isRightAligned) {
    //             const sender = this.extractSender(message);
    //             if (sender && sender !== '未知发送者' && sender.length > 1) {
    //                 rightAlignedMessages.push({
    //                     sender: sender,
    //                     element: message
    //                 });
    //             }
    //         }
    //     }

    //     // 优先使用flex-end检测结果
    //     if (flexEndMessages.length > 0) {
    //         console.log(`✅ 通过flex-end样式找到 ${flexEndMessages.length} 条主用户消息`);
            
    //         // 找出最常见的发送者（应该是主用户）
    //         const senderCounts = {};
    //         flexEndMessages.forEach(msg => {
    //             senderCounts[msg.sender] = (senderCounts[msg.sender] || 0) + 1;
    //         });
            
    //         const mostFrequentSender = Object.keys(senderCounts).reduce((a, b) => 
    //             senderCounts[a] > senderCounts[b] ? a : b
    //         );
            
    //         console.log(`🎉 通过flex-end样式检测到主用户: ${mostFrequentSender} (出现${senderCounts[mostFrequentSender]}次)`);
    //         console.log(`📊 样式统计:`, flexEndMessages[0].styleInfo);
            
    //         return {
    //             name: mostFrequentSender,
    //             source: 'flex-end-detection',
    //             method: 'css-flex-end',
    //             confidence: senderCounts[mostFrequentSender],
    //             totalFlexEndMessages: flexEndMessages.length,
    //             styleDetails: flexEndMessages[0].styleInfo
    //         };
    //     }

    //     // 备用：使用其他右对齐特征
    //     if (rightAlignedMessages.length > 0) {
    //         const senderCounts = {};
    //         rightAlignedMessages.forEach(msg => {
    //             senderCounts[msg.sender] = (senderCounts[msg.sender] || 0) + 1;
    //         });
            
    //         const mostFrequentSender = Object.keys(senderCounts).reduce((a, b) => 
    //             senderCounts[a] > senderCounts[b] ? a : b
    //         );
            
    //         console.log(`⚠️ 通过其他右对齐样式检测到主用户: ${mostFrequentSender}`);
    //         return {
    //             name: mostFrequentSender,
    //             source: 'other-alignment',
    //             method: 'css-alignment',
    //             confidence: senderCounts[mostFrequentSender]
    //         };
    //     }

    //     console.log('❌ 未能通过样式检测到主用户');
    //     return null;
    // }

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
        
        // Teams聊天消息的可能选择器（更新和扩展版本）
        const messageSelectors = [
            // 最新的Teams选择器
            '[data-tid="chat-pane-message"]',
            '[data-tid="message-pane-content"]',
            '[data-tid="chat-message-item"]',
            
            // Fluent UI组件选择器
            '.fui-ChatMessage',
            '.fui-ChatMyMessage',
            '.fui-ChatOthersMessage',
            '.fui-unstable-ChatItem',
            
            // 经典UI选择器
            '.ui-chat__item',
            '.ui-chat__message',
            '.message-body-content',
            
            // 通用选择器
            '[role="listitem"][data-tid*="message"]',
            '[role="listitem"][class*="message"]',
            '[class*="chat-message"]',
            '[class*="message-item"]',
            
            // 新版Teams可能的选择器
            '[data-automation-id="chat-message"]',
            '[data-testid*="message"]',
            '.chat-message-container',
            '.message-container'
        ];

        let messageElements = [];
        let usedSelector = '';
        
        // 找到消息容器
        for (const selector of messageSelectors) {
            messageElements = document.querySelectorAll(selector);
            console.log(`尝试选择器 "${selector}": 找到 ${messageElements.length} 个元素`);
            
            if (messageElements.length > 0) {
                console.log(`✅ 使用选择器找到消息: ${selector}`);
                usedSelector = selector;
                break;
            }
        }

        // 如果仍然没有找到消息，尝试更通用的方法
        if (messageElements.length === 0) {
            console.log('🔍 尝试通用搜索策略...');
            
            // 查找包含消息内容的div
            const potentialMessages = document.querySelectorAll('div[id*="content"], div[class*="message"], div[data-tid*="message"]');
            console.log(`通用搜索找到 ${potentialMessages.length} 个潜在消息元素`);
            
            // 过滤出真正的消息元素
            messageElements = Array.from(potentialMessages).filter(element => {
                const text = element.textContent?.trim();
                const hasText = text && text.length > 0 && text.length < 5000;
                const hasHeight = element.offsetHeight > 0;
                const notHidden = !element.hidden && element.style.display !== 'none';
                
                return hasText && hasHeight && notHidden;
            });
            
            console.log(`过滤后剩余 ${messageElements.length} 个有效消息元素`);
            usedSelector = '通用搜索';
        }

        if (messageElements.length === 0) {
            // 提供详细的调试信息
            const debugInfo = this.getDebugInfo();
            const errorMsg = `未找到聊天消息。当前页面信息: URL=${window.location.href}, 标题=${document.title}, 可见元素统计=${JSON.stringify(debugInfo)}`;
            console.error(errorMsg);
            throw new Error(errorMsg);
        }

        console.log(`📊 开始提取 ${messageElements.length} 条消息 (使用选择器: ${usedSelector})`);
        
        // 提取每条消息的信息
        messageElements.forEach((element, index) => {
            try {
                const message = this.extractMessageData(element, index, currentUser);
                if (message) {
                    messages.push(message);
                    
                    // 每处理50条消息输出一次进度
                    if ((index + 1) % 50 === 0) {
                        console.log(`📝 已处理 ${index + 1}/${messageElements.length} 条消息`);
                    }
                }
            } catch (error) {
                console.warn(`⚠️ 处理第 ${index + 1} 条消息时出错:`, error);
            }
        });

        console.log(`✅ 消息提取完成: 总计 ${messages.length} 条有效消息`);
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
        // 方法1：在消息元素内查找最新的发送者标识符
        const authorSelectors = [
            '[data-tid="message-author-name"]',
            '[data-tid="chat-message-author"]',
            '[data-automation-id="message-author"]',
            '[data-testid*="author"]'
        ];
        
        for (const selector of authorSelectors) {
            let authorElement = element.querySelector(selector);
            if (authorElement && authorElement.textContent.trim()) {
                return authorElement.textContent.trim();
            }
        }

        // 方法2：在父容器中查找（发送者通常在外层）
        const parentContainer = element.closest('.fui-Flex') || 
                               element.closest('.fui-unstable-ChatItem') ||
                               element.closest('.fui-ChatMessage') ||
                               element.closest('[class*="message"]') ||
                               element.parentElement;
        
        if (parentContainer) {
            for (const selector of authorSelectors) {
                const authorElement = parentContainer.querySelector(selector);
                if (authorElement && authorElement.textContent.trim()) {
                    return authorElement.textContent.trim();
                }
            }
        }

        // 方法3：查找所有可能的发送者选择器（扩展版本）
        const senderSelectors = [
            // Fluent UI 选择器
            '.fui-ChatMyMessage__author',
            '.fui-ChatOthersMessage__author', 
            '.fui-ChatMessage__author',
            '.fui-StyledText',
            
            // 新版UI选择器
            '[class*="author-name"]',
            '[class*="message-author"]',
            '[class*="sender-name"]',
            
            // 通用选择器
            '[id^="author-"]',
            'span[dir="auto"]',
            '.ui-chat__message__author',
            '.message-author',
            '.chat-author',
            
            // 文本特征选择器
            'span[role="text"]',
            'div[role="text"]'
        ];

        for (const selector of senderSelectors) {
            const candidates = element.querySelectorAll(selector);
            for (const candidate of candidates) {
                const text = candidate.textContent.trim();
                // 验证：发送者名字应该较短且只包含合理字符
                if (text && 
                    text.length > 1 && 
                    text.length < 100 && 
                    text.match(/^[A-Za-z\u4e00-\u9fa5\s\.\-_\(\)0-9]+$/) &&
                    !text.includes('http') && 
                    !text.includes('ago') &&
                    !text.includes('分钟') &&
                    !text.includes('小时')) {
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

        // 方法5：尝试从aria-label或title属性中提取
        const ariaLabel = element.getAttribute('aria-label');
        if (ariaLabel) {
            const senderMatch = ariaLabel.match(/(?:from|by|来自|发送者|作者)\s*:?\s*([^,]+)/i);
            if (senderMatch) {
                return senderMatch[1].trim();
            }
        }

        console.log('⚠️ 未能提取发送者信息，元素:', element.outerHTML.substring(0, 200));
        return '未知发送者';
    }

    extractContent(element) {
        // 方法1：从最新的Teams UI中提取内容
        const contentSelectors = [
            // 最新Teams选择器
            '[id^="content-"]',
            '[data-tid="message-body-content"]',
            '[data-tid="chat-message-content"]',
            '[data-automation-id="message-content"]',
            
            // Fluent UI组件选择器
            '.fui-ChatMessage__content',
            '.fui-ChatMyMessage__content',
            '.fui-ChatOthersMessage__content',
            
            // 经典选择器
            '.ui-chat__message__content',
            '.ui-chat__messagecontent__text',
            '.message-content',
            '.message-body',
            '.chat-message-text',
            
            // 通用选择器
            '[class*="message-content"]',
            '[class*="content"]'
        ];
        
        for (const selector of contentSelectors) {
            const contentElement = element.querySelector(selector);
            if (contentElement) {
                // 首先尝试获取所有p标签的文本内容
                const paragraphs = contentElement.querySelectorAll('p');
                if (paragraphs.length > 0) {
                    const content = Array.from(paragraphs).map(p => p.textContent.trim()).join('\n');
                    if (content) {
                        return this.cleanMessageContent(content);
                    }
                }
                
                // 如果p标签为空，尝试获取整个content元素的文本
                const directContent = contentElement.textContent.trim();
                if (directContent) {
                    return this.cleanMessageContent(directContent);
                }
                
                // 尝试innerHTML中是否有可读内容
                const innerHTML = contentElement.innerHTML;
                if (innerHTML && !innerHTML.includes('<') && innerHTML.trim()) {
                    return this.cleanMessageContent(innerHTML.trim());
                }
            }
        }

        // 方法2：如果专用选择器失败，尝试查找所有文本节点
        const allTextElements = element.querySelectorAll('p, span, div');
        const textContents = [];
        
        for (const textElement of allTextElements) {
            const text = textElement.textContent?.trim();
            if (text && 
                text.length > 0 && 
                text.length < 2000 && 
                !text.includes('data-tid') &&
                !text.includes('undefined') &&
                !text.match(/^\d{1,2}:\d{2}/) && // 不是时间格式
                !text.match(/^\d+分钟前/) &&
                !textContents.includes(text)) {
                
                textContents.push(text);
            }
        }
        
        if (textContents.length > 0) {
            // 选择最长的文本作为消息内容
            const longestText = textContents.reduce((a, b) => a.length > b.length ? a : b);
            if (longestText.length > 5) { // 至少要有一定长度
                return this.cleanMessageContent(longestText);
            }
        }

        // 方法3：从 role="heading" 元素中提取内容（备用方法）
        const headingElement = element.querySelector('[role="heading"]');
        if (headingElement && headingElement.textContent) {
            const fullText = headingElement.textContent.trim();
            // 移除 " by 发送者姓名" 部分，只保留消息内容
            const content = fullText.replace(/\s+by\s+.+$/, '').trim();
            if (content && content.length > 2) {
                return this.cleanMessageContent(content);
            }
        }

        // 方法4：检查是否是特殊消息类型
        const messageType = this.extractMessageType(element);
        if (messageType === 'image') {
            return '[图片]';
        } else if (messageType === 'file') {
            return '[文件]';
        } else if (messageType === 'call') {
            return '[通话]';
        } else if (messageType === 'meeting') {
            return '[会议]';
        }

        // 方法5：最后尝试直接从element获取文本
        const elementText = element.textContent?.trim();
        if (elementText && elementText.length > 2 && elementText.length < 3000) {
            // 清理掉可能的UI文本
            const cleanedText = elementText
                .replace(/\s*\d{1,2}:\d{2}\s*(AM|PM)?\s*/g, '') // 移除时间
                .replace(/\s*\d+分钟前\s*/g, '') // 移除"XX分钟前"
                .replace(/\s*刚刚\s*/g, '') // 移除"刚刚"
                .trim();
                
            if (cleanedText.length > 5) {
                return this.cleanMessageContent(cleanedText);
            }
        }

        console.log('⚠️ 未能提取消息内容，元素:', element.outerHTML.substring(0, 300));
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
            // 更新的消息选择器列表
            messageSelectors: [
                '[data-tid="chat-pane-message"]',
                '[data-tid="message-pane-content"]',
                '[data-tid="chat-message-item"]',
                '.fui-ChatMessage',
                '.fui-ChatMyMessage',
                '.fui-ChatOthersMessage',
                '.fui-unstable-ChatItem',
                '.ui-chat__item',
                '.ui-chat__message',
                '.message-body-content',
                '[role="listitem"][data-tid*="message"]',
                '[role="listitem"][class*="message"]',
                '[class*="chat-message"]',
                '[class*="message-item"]',
                '[data-automation-id="chat-message"]',
                '[data-testid*="message"]',
                '.chat-message-container',
                '.message-container'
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

    // 🤖 自动点击并扫描功能
    async autoClickAndScan(options = {}) {
        console.log('🤖 开始自动点击并扫描流程...');
        
        try {
            // 第一步：尝试展开聊天历史记录
            await this.expandChatHistory();
            
            // 第二步：滚动加载更多消息
            if (options.loadMoreMessages !== false) {
                await this.scrollToLoadMoreMessages();
            }
            
            // 第三步：点击可能隐藏的消息展开按钮
            await this.expandHiddenMessages();
            
            // 第四步：等待内容稳定
            await this.waitForContentStable();
            
            // 第五步：进行正常扫描
            return await this.scanChatMessages();
            
        } catch (error) {
            console.error('❌ 自动点击扫描失败:', error);
            throw error;
        }
    }

    // 展开聊天历史记录
    async expandChatHistory() {
        console.log('🔍 寻找聊天历史展开按钮...');
        
        const expandButtons = [
            'button[title*="历史"]',
            'button[title*="History"]',
            'button[title*="展开"]',
            'button[title*="Expand"]',
            'button[title*="查看更多"]',
            'button[title*="Show more"]',
            '.expand-button',
            '[aria-label*="展开"]',
            '[aria-label*="expand"]',
            '[data-tid*="expand"]',
            '[data-tid*="history"]'
        ];

        for (const selector of expandButtons) {
            const button = document.querySelector(selector);
            if (button && !button.disabled && button.offsetWidth > 0) {
                console.log(`✅ 找到展开按钮: ${selector}`);
                await this.simulateClick(button);
                await this.delay(1500); // 等待加载
                return true;
            }
        }
        
        console.log('ℹ️ 未找到聊天历史展开按钮');
        return false;
    }

    // 滚动加载更多消息
    async scrollToLoadMoreMessages(options = {}) {
        console.log('📜 开始滚动加载更多消息...');
        
        const chatContainer = this.findChatContainer();
        if (!chatContainer) {
            console.log('⚠️ 未找到聊天容器');
            return false;
        }

        const initialMessageCount = this.getMessageCount();
        console.log(`📊 初始消息数量: ${initialMessageCount}`);
        
        let attempts = 0;
        const maxAttempts = options.maxScrollAttempts || 5;
        let lastMessageCount = initialMessageCount;
        
        while (attempts < maxAttempts) {
            attempts++;
            console.log(`📜 滚动尝试 ${attempts}/${maxAttempts}`);
            
            // 滚动到顶部
            chatContainer.scrollTop = 0;
            await this.delay(1000);
            
            // 检查是否有加载指示器
            const loadingIndicator = document.querySelector('[data-tid="chat-loading"], .loading, .spinner, [class*="loading"]');
            if (loadingIndicator) {
                console.log('⏳ 检测到加载指示器，等待加载完成...');
                await this.waitForElementToDisappear(loadingIndicator);
            }
            
            // 检查消息数量是否增加
            const currentMessageCount = this.getMessageCount();
            console.log(`📊 当前消息数量: ${currentMessageCount}`);
            
            if (currentMessageCount > lastMessageCount) {
                console.log(`✅ 加载了 ${currentMessageCount - lastMessageCount} 条新消息`);
                lastMessageCount = currentMessageCount;
                await this.delay(500); // 等待渲染完成
            } else {
                console.log('ℹ️ 没有加载到新消息，可能已到顶部');
                break;
            }
        }
        
        console.log(`📜 滚动完成，总消息数量: ${lastMessageCount}`);
        return {
            initialCount: initialMessageCount,
            finalCount: lastMessageCount,
            loaded: lastMessageCount - initialMessageCount
        };
    }

    // 展开隐藏的消息
    async expandHiddenMessages() {
        console.log('🔍 寻找隐藏消息的展开按钮...');
        
        const expandSelectors = [
            'button[title*="展开"]',
            'button[title*="Show more"]',
            'button[title*="查看更多"]',
            'button[aria-label*="展开"]',
            'button[aria-label*="expand"]',
            '.expand-message',
            '.show-more',
            '[data-tid*="expand"]',
            '[data-tid*="show-more"]'
        ];

        let expandedCount = 0;
        
        for (const selector of expandSelectors) {
            const buttons = document.querySelectorAll(selector);
            for (const button of buttons) {
                if (button && !button.disabled && button.offsetWidth > 0) {
                    console.log(`✅ 展开隐藏消息: ${selector}`);
                    await this.simulateClick(button);
                    await this.delay(300);
                    expandedCount++;
                }
            }
        }
        
        if (expandedCount > 0) {
            console.log(`✅ 展开了 ${expandedCount} 个隐藏消息`);
            await this.delay(1000); // 等待内容加载
        } else {
            console.log('ℹ️ 未找到隐藏消息');
        }
        
        return expandedCount;
    }

    // 模拟点击
    async simulateClick(element) {
        if (!element) return false;
        
        console.log(`🖱️ 模拟点击元素:`, element);
        
        // 滚动到元素可见
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        await this.delay(200);
        
        // 创建并触发点击事件
        const clickEvent = new MouseEvent('click', {
            view: window,
            bubbles: true,
            cancelable: true,
            clientX: element.getBoundingClientRect().left + element.offsetWidth / 2,
            clientY: element.getBoundingClientRect().top + element.offsetHeight / 2
        });
        
        element.dispatchEvent(clickEvent);
        
        // 也尝试直接调用click方法
        if (typeof element.click === 'function') {
            element.click();
        }
        
        return true;
    }

    // 等待内容稳定
    async waitForContentStable(timeout = 3000) {
        console.log('⏳ 等待页面内容稳定...');
        
        return new Promise((resolve) => {
            let lastCount = this.getMessageCount();
            let stableCount = 0;
            const requiredStableChecks = 3;
            
            const checkStability = () => {
                const currentCount = this.getMessageCount();
                
                if (currentCount === lastCount) {
                    stableCount++;
                    if (stableCount >= requiredStableChecks) {
                        console.log('✅ 页面内容已稳定');
                        resolve(true);
                        return;
                    }
                } else {
                    stableCount = 0;
                    lastCount = currentCount;
                }
                
                setTimeout(checkStability, 500);
            };
            
            setTimeout(() => {
                console.log('⏰ 等待超时，继续执行');
                resolve(false);
            }, timeout);
            
            checkStability();
        });
    }

    // 辅助方法
    findChatContainer() {
        const selectors = [
            '[data-tid="chat-pane-message"]',
            '.ui-chat__messagelist',
            '[role="log"]',
            '.thread-body',
            '.ui-chat__item'
        ];
        
        for (const selector of selectors) {
            const element = document.querySelector(selector);
            if (element) {
                // 找到包含这个元素的可滚动父容器
                let parent = element.parentElement;
                while (parent && parent !== document.body) {
                    const style = window.getComputedStyle(parent);
                    if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
                        return parent;
                    }
                    parent = parent.parentElement;
                }
                return element.parentElement;
            }
        }
        
        return null;
    }

    getMessageCount() {
        const messageSelectors = [
            '[data-tid="chat-pane-message"]',
            '.ui-chat__item',
            '.message-body',
            '.fui-Message'
        ];
        
        for (const selector of messageSelectors) {
            const elements = document.querySelectorAll(selector);
            if (elements.length > 0) {
                return elements.length;
            }
        }
        
        return 0;
    }

    async waitForElementToDisappear(element, timeout = 5000) {
        return new Promise((resolve) => {
            const startTime = Date.now();
            
            const checkDisappear = () => {
                if (!element.offsetParent || element.style.display === 'none') {
                    resolve(true);
                    return;
                }
                
                if (Date.now() - startTime > timeout) {
                    resolve(false);
                    return;
                }
                
                setTimeout(checkDisappear, 100);
            };
            
            checkDisappear();
        });
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    extractParticipants(messages, currentUser) {
        const participantsMap = new Map();
        
        messages.forEach((message, index) => {
            if (message.sender && message.sender.trim()) {
                const senderName = message.sender.trim();
                
                if (!participantsMap.has(senderName)) {
                    participantsMap.set(senderName, {
                        name: senderName,
                        messageCount: 0,
                        firstMessageIndex: index,
                        isCurrentUser: message.isCurrentUser,
                        messageTypes: new Set()
                    });
                }
                
                const participant = participantsMap.get(senderName);
                participant.messageCount++;
                if (message.messageType) {
                    participant.messageTypes.add(message.messageType);
                }
            }
        });
        
        // 转换为数组并排序
        const participants = Array.from(participantsMap.values()).map(p => ({
            ...p,
            messageTypes: Array.from(p.messageTypes)
        }));
        
        // 按消息数量降序排序，当前用户排在最前面
        participants.sort((a, b) => {
            if (a.isCurrentUser !== b.isCurrentUser) {
                return a.isCurrentUser ? -1 : 1;
            }
            return b.messageCount - a.messageCount;
        });
        
        console.log('👥 参与者详细信息:');
        participants.forEach(p => {
            console.log(`  - ${p.name}: ${p.messageCount}条消息 ${p.isCurrentUser ? '(当前用户)' : ''}`);
        });
        
        return participants;
    }

    // 新增：查找聊天框中的引用消息
    findQuotedMessageInChat() {
        console.log('🔍 开始查找引用消息...');
        console.log('🔍 当前页面URL:', window.location.href);
        console.log('🔍 页面标题:', document.title);
        
        // 精简的聊天框选择器（保留最有效的）
        const chatBoxSelectors = [
            'div[data-tid="ckeditor"]',
            '.fui-Primitive[contenteditable="true"]',
            'div[role="textbox"][contenteditable="true"]'
        ];
        
        let chatBox = null;
        for (const selector of chatBoxSelectors) {
            chatBox = document.querySelector(selector);
            if (chatBox) {
                console.log('✅ 找到聊天框，使用选择器:', selector);
                break;
            }
        }
        
        if (!chatBox) {
            console.log('❌ 尝试过的聊天框选择器:', chatBoxSelectors);
            throw new Error('未找到聊天框，可能页面结构发生了变化');
        }
        
        console.log('✅ 找到聊天框:', chatBox);
        
        // 精简的引用卡片选择器（保留最有效的）
        const cardSelectors = [
            'card[contenteditable="false"]',
            'card',
            '[itemscope="QuotedReplyCard"]',
            '[data-itemprops]'
        ];
        
        let card = null;
        for (const selector of cardSelectors) {
            card = chatBox.querySelector(selector);
            if (card) {
                console.log('✅ 找到引用卡片，使用选择器:', selector);
                break;
            }
        }
        
        if (!card) {
            console.log('❌ 尝试过的引用卡片选择器:', cardSelectors);
            throw new Error('聊天框中未找到引用消息卡片');
        }
        
        console.log('✅ 找到引用卡片:', card);
        
        // 解析 data-itemprops
        const itemPropsStr = card.getAttribute('data-itemprops');
        if (!itemPropsStr) {
            throw new Error('引用卡片缺少data-itemprops属性');
        }
        
        console.log('📄 data-itemprops原始数据:', itemPropsStr);
        
        let info = {};
        try {
            info = JSON.parse(itemPropsStr);
            console.log('✅ 成功解析引用消息信息:', info);
        } catch (e) {
            console.error('❌ 解析data-itemprops失败:', e);
            console.error('❌ 原始数据:', itemPropsStr);
            throw new Error('引用消息信息解析失败: ' + e.message);
        }
        
        return info;
    }
}

// 初始化聊天读取器
const teamsChatReader = new TeamsChatReader();
