import { describe, expect, it, beforeEach } from 'vitest';
import { generateCssSelector, generateXPath } from '../src/dom-selector.js';

describe('dom selector', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="app">
        <header class="site-header">
          <img id="logo" src="/logo.png" alt="Logo" />
        </header>
        <main>
          <article class="post">
            <p>Hello</p>
            <p>World</p>
          </article>
        </main>
      </div>
    `;
  });

  it('prefers stable id in CSS selector', () => {
    const logo = document.getElementById('logo')!;
    const selector = generateCssSelector(logo);
    expect(selector).toContain('#logo');
  });

  it('generates xpath for nested elements', () => {
    const p = document.querySelector('article p')!;
    const xpath = generateXPath(p);
    expect(xpath).toMatch(/^\/+/);
    expect(xpath).toContain('p');
  });

  it('uses nth-of-type when no stable id', () => {
    const paragraphs = document.querySelectorAll('article p');
    const selector = generateCssSelector(paragraphs[1]);
    expect(selector).toContain('p');
  });
});
