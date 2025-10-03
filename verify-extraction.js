// verify-extraction.js - 验证更新后的提取逻辑

function verifyExtraction() {
    console.log('🔍 验证更新后的消息提取逻辑...');
    console.log('=====================================');
    
    // 查找所有消息元素
    const messageElements = document.querySelectorAll('[data-tid="chat-pane-message"]');
    console.log(`找到 ${messageElements.length} 个消息元素`);
    
    if (messageElements.length === 0) {
        console.warn('❌ 没有找到消息元素');
        return;
    }
    
    // 测试聊天标题提取
    console.log('\n📋 测试聊天标题提取:');
    const pageTitle = document.title;
    console.log(`  页面标题: "${pageTitle}"`);
    
    if (pageTitle && pageTitle.includes(' | ')) {
        const parts = pageTitle.split(' | ');
        if (parts.length >= 2) {
            console.log(`  ✅ 提取的聊天标题: "${parts[1].trim()}"`);
        }
    }
    
    // 测试前3个消息的提取
    console.log('\n📧 测试消息提取:');
    for (let i = 0; i < Math.min(3, messageElements.length); i++) {
        const element = messageElements[i];
        console.log(`\n--- 消息 #${i + 1} ---`);
        
        // 测试发送者提取
        console.log('👤 发送者提取:');
        
        // 方法1：在消息元素内查找
        let authorElement = element.querySelector('[data-tid="message-author-name"]');
        if (authorElement) {
            console.log(`  ✅ 在消息内找到发送者: "${authorElement.textContent.trim()}"`);
        } else {
            console.log('  ❌ 消息内未找到 [data-tid="message-author-name"]');
            
            // 方法2：在父容器中查找（因为发送者可能在外层）
            const parentContainer = element.closest('.fui-Flex') || element.parentElement;
            if (parentContainer) {
                authorElement = parentContainer.querySelector('[data-tid="message-author-name"]');
                if (authorElement) {
                    console.log(`  ✅ 在父容器找到发送者: "${authorElement.textContent.trim()}"`);
                } else {
                    console.log('  ❌ 父容器也未找到 [data-tid="message-author-name"]');
                    
                    // 方法3：查找所有可能的发送者元素
                    console.log('  🔍 搜索所有可能的发送者元素:');
                    const possibleAuthorSelectors = [
                        '.fui-ChatMyMessage__author span',
                        '.fui-StyledText',
                        '[id^="author-"]',
                        'span[dir="auto"]'
                    ];
                    
                    let found = false;
                    possibleAuthorSelectors.forEach(selector => {
                        const candidates = element.querySelectorAll(selector);
                        candidates.forEach((candidate, index) => {
                            const text = candidate.textContent.trim();
                            if (text && text.length > 0 && text.length < 50) {
                                console.log(`     候选 ${selector}[${index}]: "${text}"`);
                                if (!found && text.match(/^[A-Za-z\u4e00-\u9fa5\s]+$/)) {
                                    console.log(`     ⭐ 可能是发送者: "${text}"`);
                                    found = true;
                                }
                            }
                        });
                    });
                }
            }
            
            // 方法4：尝试从heading提取
            const headingElement = element.querySelector('[role="heading"]');
            if (headingElement) {
                const fullText = headingElement.textContent.trim();
                console.log(`  📝 Heading文本: "${fullText}"`);
                const byMatch = fullText.match(/\s+by\s+(.+)$/);
                if (byMatch) {
                    console.log(`  ⚠️  从heading提取发送者: "${byMatch[1].trim()}"`);
                } else {
                    console.log('  ❌ Heading中未找到 "by" 模式');
                }
            } else {
                console.log('  ❌ 未找到 [role="heading"]');
            }
        }
        
        // 测试内容提取
        console.log('💬 内容提取:');
        const contentElement = element.querySelector('[id^="content-"]');
        if (contentElement) {
            const paragraphs = contentElement.querySelectorAll('p');
            if (paragraphs.length > 0) {
                const content = Array.from(paragraphs).map(p => p.textContent.trim()).join('\n');
                console.log(`  ✅ 找到内容 (从p标签): "${content}"`);
                
                // 如果p标签内容为空，检查整个content元素
                if (!content) {
                    const directContent = contentElement.textContent.trim();
                    console.log(`  ⚠️  p标签为空，尝试直接文本: "${directContent}"`);
                    
                    // 检查content元素的HTML结构
                    console.log(`  🔍 Content元素HTML: ${contentElement.innerHTML.substring(0, 200)}`);
                }
            } else {
                const directContent = contentElement.textContent.trim();
                console.log(`  ✅ 找到内容 (直接文本): "${directContent}"`);
            }
        } else {
            console.log('  ❌ 未找到 [id^="content-"]');
            
            // 尝试其他内容选择器
            const altContentSelectors = [
                '.fui-Primitive[aria-label]',
                '[data-tid="message-body-content"]',
                '.message-content',
                'p'
            ];
            
            let foundAltContent = false;
            altContentSelectors.forEach(selector => {
                if (!foundAltContent) {
                    const altElement = element.querySelector(selector);
                    if (altElement && altElement.textContent.trim()) {
                        console.log(`  ⚠️  备用方法找到内容 (${selector}): "${altElement.textContent.trim()}"`);
                        foundAltContent = true;
                    }
                }
            });
            
            // 尝试从heading提取
            if (!foundAltContent) {
                const headingElement = element.querySelector('[role="heading"]');
                if (headingElement) {
                    const fullText = headingElement.textContent.trim();
                    const content = fullText.replace(/\s+by\s+.+$/, '').trim();
                    console.log(`  ⚠️  从heading提取内容: "${content}"`);
                }
            }
        }
        
        // 测试时间戳提取
        console.log('⏰ 时间戳提取:');
        const timeElement = element.querySelector('time');
        if (timeElement) {
            const datetime = timeElement.getAttribute('datetime');
            const title = timeElement.getAttribute('title');
            const textContent = timeElement.textContent.trim();
            
            console.log(`  ✅ 找到time元素:`);
            console.log(`     datetime: "${datetime}"`);
            console.log(`     title: "${title}"`);
            console.log(`     文本: "${textContent}"`);
            
            if (datetime) {
                try {
                    const date = new Date(datetime);
                    console.log(`     ✅ 转换后的时间: "${date.toLocaleString()}"`);
                } catch (e) {
                    console.log(`     ❌ 时间转换失败: ${e.message}`);
                }
            }
        } else {
            console.log('  ❌ 未找到 time 元素');
            
            // 尝试从data-mid提取
            const mid = element.getAttribute('data-mid');
            if (mid) {
                try {
                    const timestamp = parseInt(mid);
                    if (timestamp > 1000000000000) {
                        const date = new Date(timestamp);
                        console.log(`  ⚠️  从data-mid提取时间: "${date.toLocaleString()}"`);
                    }
                } catch (e) {
                    console.log(`  ❌ data-mid解析失败: ${mid}`);
                }
            }
        }
    }
    
    console.log('\n✅ 验证完成！');
    console.log('📋 如果提取结果正确，扩展应该能正常工作了。');
}

// 运行验证
verifyExtraction();
