// tools/pdfTool.js — PDF 解析工具
// 使用 pdf-parse 库，无需 API Key

import pdfParse from 'pdf-parse';

export class PDFTool {
  // 解析 PDF 文件 Buffer
  async parse(buffer) {
    try {
      const data = await pdfParse(buffer);
      return {
        text: data.text,
        pages: data.numpages,
        metadata: data.info || {},
        success: true,
      };
    } catch (error) {
      return {
        text: '',
        pages: 0,
        metadata: {},
        success: false,
        error: error.message,
      };
    }
  }

  // 提取 PDF 文本（按页）
  async extractPages(buffer, pageNumbers = null) {
    const data = await pdfParse(buffer);
    const pages = data.pages || [];

    if (!pageNumbers) {
      return pages.map((text, i) => ({ page: i + 1, text }));
    }

    return pageNumbers
      .filter(p => p >= 1 && p <= pages.length)
      .map(p => ({ page: p, text: pages[p - 1] }));
  }
}

export default PDFTool;
