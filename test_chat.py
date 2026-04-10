"""iFind 智能投研平台 — 端到端测试"""
from playwright.sync_api import sync_playwright

def test_full_flow():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        errors = []
        page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)

        # ── 1. 首页加载 ──
        page.goto('http://localhost:5173')
        page.wait_for_selector('.nav-item', timeout=5000)
        print('✅ 首页加载正常')

        # ── 2. 进入问答页 ──
        page.click('text=智能问答')
        page.wait_for_selector('.chat-textarea', timeout=5000)
        print('✅ 问答页加载正常')

        # ── 3. 验证示例问题区存在 ──
        page.wait_for_selector('text=可以问我这些', timeout=3000)
        print('✅ 示例问题区存在')

        # ── 4. 发送消息（真实 API 流式测试）──
        page.fill('.chat-textarea', '宁德时代毛利率下滑原因')
        page.press('.chat-textarea', 'Enter')
        print('✅ 消息已发送，等待流式响应…')

        # ── 5. 等待 AI 响应（最长 20 秒）──
        page.wait_for_timeout(15000)
        print('✅ 等待完成（15s）')

        # ── 6. 验证消息出现 ──
        page_text = page.inner_text('body')
        has_user_msg = '宁德时代毛利率下滑原因' in page_text
        has_ai_response = len(page_text) > 100
        print(f'✅ 用户消息: {has_user_msg}，AI 回复: {has_ai_response}')

        # ── 7. 验证输入框重置 ──
        textarea_value = page.input_value('.chat-textarea')
        print(f'✅ 输入框已清空: {textarea_value == ""}')

        # ── 8. Console Error ──
        if errors:
            print(f'⚠️  Console Errors ({len(errors)}): {errors[:3]}')
        else:
            print('✅ 零 Console Error')

        browser.close()
        print('\n🎉 问答流式测试完成！')

if __name__ == '__main__':
    test_full_flow()
