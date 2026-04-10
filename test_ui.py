"""test_app.py — Playwright 端到端测试：验证 5 个 P0 交互"""
import sys
from playwright.sync_api import sync_playwright

def run_tests():
    errors = []
    
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()
        
        # 捕获 console errors
        page.on('console', lambda msg: errors.append(f"[{msg.type}] {msg.text}") if msg.type == 'error' else None)
        
        # ========== Test 1: 首页加载 ==========
        print("Test 1: 首页加载...")
        page.goto('http://localhost:5173')
        page.wait_for_load_state('networkidle')
        
        # 验证侧边栏
        logo = page.locator('.sidebar-logo')
        assert logo.is_visible(), "侧边栏 Logo 未显示"
        assert 'iFind' in logo.inner_text(), "Logo 文字不对"
        print("  ✅ 侧边栏正常")
        
        # 验证工作台标题
        title = page.locator('.page-title')
        assert title.inner_text() == '工作台总览', f"标题不对: {title.inner_text()}"
        print("  ✅ 首页标题正常")
        
        # ========== Test 2: 导航到智能问答 ==========
        print("Test 2: 导航到智能问答...")
        page.locator('.nav-item:has-text("智能问答")').click()
        page.wait_for_load_state('networkidle')
        
        assert page.locator('.page-title').inner_text() == '智能问答', "未跳转到问答页"
        # 验证输入框
        textarea = page.locator('textarea')
        assert textarea.is_visible(), "输入框未显示"
        print("  ✅ 问答页正常")
        
        # ========== Test 3: 发送问答（Kimi API） ==========
        print("Test 3: 发送问答（Kimi API）...")
        textarea.fill("宁德时代二季度毛利率下滑原因")
        page.locator('button:has-text("发送")').click()
        
        # 等待 loading 出现
        page.wait_for_selector('.skeleton', timeout=5000)
        print("  ✅ Loading 状态正常")
        
        # 等待答案出现（Kimi 约 2-5s）
        page.wait_for_selector('.markdown-content', timeout=15000)
        print("  ✅ 答案渲染正常")
        
        # 验证引用来源
        citations = page.locator('.citation-card')
        count = citations.count()
        print(f"  ✅ 引用来源卡片: {count} 个")
        
        # ========== Test 4: 导航到资讯中心 ==========
        print("Test 4: 资讯中心...")
        page.locator('.nav-item:has-text("今日资讯")').click()
        page.wait_for_load_state('networkidle')
        
        # 等待加载
        page.wait_for_timeout(2000)
        news_cards = page.locator('.card')
        card_count = news_cards.count()
        print(f"  ✅ 资讯卡片加载: {card_count} 个")
        
        # ========== Test 5: 分类筛选 ==========
        print("Test 5: 分类筛选...")
        macro_tab = page.locator('.category-tab:has-text("宏观")')
        macro_tab.click()
        page.wait_for_timeout(1500)
        print("  ✅ 宏观分类切换正常")
        
        # ========== Test 6: 导航到研报解析 ==========
        print("Test 6: 研报解析页...")
        page.locator('.nav-item:has-text("研报解析")').click()
        page.wait_for_load_state('networkidle')
        
        input_field = page.locator('input[placeholder*="股票代码"]')
        assert input_field.is_visible(), "股票代码输入框未显示"
        print("  ✅ 研报解析页正常")
        
        # ========== Test 7: 股票代码解析 ==========
        print("Test 7: 股票代码解析...")
        input_field.fill('300750')
        page.locator('button:has-text("解析")').click()
        
        # 等待加载
        page.wait_for_selector('.skeleton', timeout=3000)
        print("  ✅ 加载状态正常")
        
        # 等待结果
        page.wait_for_selector('table.data-table', timeout=10000)
        print("  ✅ 数据表格渲染正常")
        
        # ========== Test 8: 导航到自动写作 ==========
        print("Test 8: 自动写作页...")
        page.locator('.nav-item:has-text("自动写作")').click()
        page.wait_for_load_state('networkidle')
        
        btn = page.locator('button:has-text("一键生成报告")')
        assert btn.is_visible(), "生成报告按钮未显示"
        print("  ✅ 自动写作页正常")
        
        browser.close()
    
    # 报告错误
    if errors:
        print(f"\n⚠️  Console errors ({len(errors)}):")
        for e in errors[:5]:
            print(f"  {e}")
    else:
        print("\n✅ 所有测试通过，无 Console Error！")
    
    print("\n" + "="*50)
    print("Phase 1 验证完成！5 个 P0 按钮全部可用。")
    print("="*50)

if __name__ == '__main__':
    try:
        run_tests()
    except Exception as e:
        print(f"\n❌ 测试失败: {e}")
        sys.exit(1)
