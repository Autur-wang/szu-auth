/* ============================================================
 * 深大体育 · 登录 / 注册
 * 模拟后端（localStorage）
 * ============================================================ */

(function () {
  'use strict';

  const LS = {
    USERS:   'szu_auth.users',
    CURRENT: 'szu_auth.currentUser',
    REMEMBER:'szu_auth.remembered',
  };

  function load(k,d) { try { const v = JSON.parse(localStorage.getItem(k)); return v==null?d:v; } catch { return d; } }
  function save(k,v) { localStorage.setItem(k, JSON.stringify(v)); }

  // ========== 工具 ==========
  function toast(msg, kind='info', timeout=2800) {
    const box = document.getElementById('toasts');
    const el = document.createElement('div');
    el.className = `toast toast--${kind}`;
    el.innerText = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 0.32s, transform 0.32s';
      el.style.opacity = '0'; el.style.transform = 'translateX(16px)';
      setTimeout(() => el.remove(), 400);
    }, timeout);
  }

  // 简单的密码 hash（仅演示用，真实系统必须在服务端 bcrypt）
  async function hash(str) {
    const data = new TextEncoder().encode(str);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2,'0')).join('');
  }

  // ========== 登录 ==========
  async function handleLogin(e) {
    e.preventDefault();
    const idEl = document.getElementById('li-id');
    const pwdEl = document.getElementById('li-pwd');
    const remEl = document.getElementById('li-remember');

    // 清状态
    [idEl, pwdEl].forEach(el => el.closest('.field').classList.remove('has-error'));

    const id = idEl.value.trim();
    const pwd = pwdEl.value;
    let ok = true;
    if (!id) { idEl.closest('.field').classList.add('has-error'); ok = false; }
    if (!pwd) { pwdEl.closest('.field').classList.add('has-error'); ok = false; }
    if (!ok) return;

    const users = load(LS.USERS, []);
    // 按 学号 或 邮箱 匹配
    const user = users.find(u => u.sid === id || u.email.toLowerCase() === id.toLowerCase());
    if (!user) {
      idEl.closest('.field').classList.add('has-error');
      idEl.closest('.field').querySelector('.field__error').textContent = '账号不存在，先去注册吧';
      toast('账号不存在', 'error');
      return;
    }
    const h = await hash(pwd);
    if (h !== user.pwdHash) {
      pwdEl.closest('.field').classList.add('has-error');
      pwdEl.closest('.field').querySelector('.field__error').textContent = '密码不正确';
      toast('密码错误', 'error');
      return;
    }
    save(LS.CURRENT, { sid: user.sid, name: user.name, email: user.email, loginAt: Date.now() });
    if (remEl.checked) save(LS.REMEMBER, id); else localStorage.removeItem(LS.REMEMBER);

    toast(`✓ 登录成功，欢迎 ${user.name}`, 'success', 1600);
    setTimeout(() => {
      window.location.href = '../szu-booking/index.html';
    }, 900);
  }

  // ========== 注册 ==========
  async function handleRegister(e) {
    e.preventDefault();
    const fields = {
      name:   document.getElementById('rg-name'),
      sid:    document.getElementById('rg-sid'),
      email:  document.getElementById('rg-email'),
      pwd:    document.getElementById('rg-pwd'),
      pwd2:   document.getElementById('rg-pwd2'),
      agree:  document.getElementById('rg-agree'),
    };
    Object.values(fields).forEach(el => el && el.closest('.field') && el.closest('.field').classList.remove('has-error'));

    let ok = true;
    if (!fields.name.value.trim()) { fields.name.closest('.field').classList.add('has-error'); ok = false; }
    if (!/^20\d{2}2\d{6}$/.test(fields.sid.value.trim())) { fields.sid.closest('.field').classList.add('has-error'); ok = false; }
    if (!/^[^\s@]+@(mails\.)?szu\.edu\.cn$/i.test(fields.email.value.trim())) { fields.email.closest('.field').classList.add('has-error'); ok = false; }
    if (!validatePassword(fields.pwd.value)) { fields.pwd.closest('.field').classList.add('has-error'); ok = false; }
    if (fields.pwd.value !== fields.pwd2.value) { fields.pwd2.closest('.field').classList.add('has-error'); ok = false; }
    if (!fields.agree.checked) { toast('请先同意服务协议', 'error'); ok = false; }
    if (!ok) { toast('请修正标红的字段', 'error'); return; }

    const users = load(LS.USERS, []);
    if (users.find(u => u.sid === fields.sid.value.trim())) {
      fields.sid.closest('.field').classList.add('has-error');
      fields.sid.closest('.field').querySelector('.field__error').textContent = '这个学号已经注册过了';
      toast('学号已存在，直接登录吧', 'error');
      return;
    }
    if (users.find(u => u.email.toLowerCase() === fields.email.value.trim().toLowerCase())) {
      fields.email.closest('.field').classList.add('has-error');
      fields.email.closest('.field').querySelector('.field__error').textContent = '这个邮箱已绑定其它账号';
      toast('邮箱已被占用', 'error');
      return;
    }

    const h = await hash(fields.pwd.value);
    users.push({
      sid: fields.sid.value.trim(),
      name: fields.name.value.trim(),
      email: fields.email.value.trim(),
      pwdHash: h,
      createdAt: Date.now(),
    });
    save(LS.USERS, users);
    toast(`✓ ${fields.name.value.trim()} 注册成功，正在为你登录`, 'success', 1600);
    // 自动登入并跳转
    save(LS.CURRENT, { sid: fields.sid.value.trim(), name: fields.name.value.trim(), email: fields.email.value.trim(), loginAt: Date.now() });
    setTimeout(() => {
      window.location.href = '../szu-booking/index.html';
    }, 1100);
  }

  function validatePassword(pwd) {
    return pwd.length >= 8 && /[A-Za-z]/.test(pwd) && /\d/.test(pwd);
  }

  function pwdStrength(pwd) {
    let score = 0;
    if (pwd.length >= 8)  score++;
    if (pwd.length >= 12) score++;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
    if (/\d/.test(pwd) && /[^\w\s]/.test(pwd)) score++;
    return score;
  }

  function updateStrengthUI() {
    const pwd = document.getElementById('rg-pwd').value;
    const bars = document.querySelectorAll('.strength__bar');
    const label = document.getElementById('strengthLabel');
    const score = pwdStrength(pwd);
    const labels = ['太弱', '一般', '较好', '很棒', '极强'];
    bars.forEach((b, i) => {
      b.className = 'strength__bar';
      if (i < score) b.classList.add('is-on-' + Math.min(4, score));
    });
    label.textContent = pwd.length === 0 ? '密码强度' : `密码强度：${labels[score]}`;
  }

  // ========== Tabs ==========
  function switchTab(target) {
    document.querySelectorAll('.tab').forEach(t => t.classList.toggle('is-active', t.dataset.target === target));
    document.querySelectorAll('.panel').forEach(p => p.classList.toggle('is-active', p.id === 'panel-' + target));

    const title = document.getElementById('cardTitle');
    const sub = document.getElementById('cardSub');
    if (target === 'login') {
      title.textContent = '欢迎回来';
      sub.textContent = '用你的深大账号登录';
    } else {
      title.textContent = '创建账号';
      sub.textContent = '只需 60 秒，即可开始使用';
    }
  }

  // ========== 密码显隐 ==========
  function toggleReveal(btn) {
    const input = document.getElementById(btn.dataset.target);
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    btn.textContent = showing ? '显示' : '隐藏';
  }

  // ========== 忘记密码模拟 ==========
  function forgot() {
    toast('演示系统：请联系管理员重置。真实环境会发送邮件。', 'info', 3200);
  }

  // ========== 社交登录模拟 ==========
  function socialLogin(provider) {
    const names = { lark: '飞书', wechat: '微信', szu: '深大 SSO' };
    toast(`${names[provider]} 登录演示：模拟跳转中…`, 'info', 1400);
    // 自动用演示账号登入
    setTimeout(() => {
      const demoUser = { sid: '20222' + Math.floor(100000 + Math.random()*900000), name: `${names[provider]}同学`, email: `demo-${provider}@mails.szu.edu.cn`, loginAt: Date.now() };
      save(LS.CURRENT, demoUser);
      toast(`✓ 欢迎 ${demoUser.name}`, 'success', 1200);
      setTimeout(() => {
        window.location.href = '../szu-booking/index.html';
      }, 900);
    }, 1500);
  }

  // ========== 兼容提示 ==========
  function checkCompat() {
    const hint = document.getElementById('hint');
    const hasBackdrop = CSS.supports('backdrop-filter', 'blur(1px)')
                      || CSS.supports('-webkit-backdrop-filter', 'blur(1px)');
    const hasSvgBackdrop = CSS.supports('backdrop-filter', 'url(#a)');
    if (!hasBackdrop) {
      hint.textContent = '✱ 你的浏览器不支持 backdrop-filter —— 已降级为半透明纯色';
    } else if (!hasSvgBackdrop) {
      hint.textContent = '✱ 当前浏览器不支持 SVG 位移玻璃效果（仅 Chrome/Chromium 支持）——已用 blur+saturate 降级';
    } else {
      hint.textContent = '✓ Liquid Glass 全部生效（Chrome 原生 SVG 位移）';
    }
  }

  // ========== Init ==========
  document.addEventListener('DOMContentLoaded', () => {
    // 已登录 → 直接带去预约页
    const cur = load(LS.CURRENT, null);
    if (cur && Date.now() - cur.loginAt < 7 * 24 * 3600 * 1000) {
      // 给个小提示，不强制跳（让用户可以主动登出/重登）
      const name = cur.name || cur.sid;
      toast(`已识别你：${name}。2 秒后自动进入预约…`, 'info', 1800);
      setTimeout(() => { window.location.href = '../szu-booking/index.html'; }, 2000);
    }

    // 预填已记住的账号
    const remembered = load(LS.REMEMBER, null);
    if (remembered) document.getElementById('li-id').value = remembered;

    // Tabs 切换
    document.querySelectorAll('.tab').forEach(t => {
      t.addEventListener('click', () => switchTab(t.dataset.target));
    });
    document.querySelectorAll('[data-go]').forEach(b => {
      b.addEventListener('click', () => switchTab(b.dataset.go));
    });

    // 密码显隐
    document.querySelectorAll('.field__reveal').forEach(b => {
      b.addEventListener('click', () => toggleReveal(b));
    });

    // 密码强度
    const rgPwd = document.getElementById('rg-pwd');
    rgPwd.addEventListener('input', updateStrengthUI);

    // 提交
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('registerForm').addEventListener('submit', handleRegister);

    document.getElementById('forgotLink').addEventListener('click', (e) => {
      e.preventDefault(); forgot();
    });

    checkCompat();
  });

  window.App = { socialLogin };
})();
