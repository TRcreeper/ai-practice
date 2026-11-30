'use strict';

(() => {
  const effects = [
    {
      id: 'net', name: '点线网络', file: 'net.gif', placement: '技术汇报封面',
      reference: 'Vanta.js · NET', url: 'https://www.vantajs.com/?effect=net',
      description: '发光的节点在深蓝底色上缓缓连线。原站可在 More Effects 里选择 Net 调色。',
      direction: '把动图放在第 1 页右半边，给左侧的标题和汇报人留出整块空白。'
    },
    {
      id: 'aurora', name: '流动极光', file: 'aurora.gif', placement: '收尾页背景',
      reference: 'React Bits · Aurora', url: 'https://reactbits.dev/backgrounds/aurora',
      description: '青紫色光带沿画面上沿浮动，下半幅留暗，适合叠一行浅色文字。',
      direction: '把动图铺在第 3 页底层，光带在上，用可编辑的浅色文字在左下方写收尾的那句话。'
    },
    {
      id: 'orbit', name: '轨迹描线', file: 'orbit-pin.gif', placement: '校园观察内容页',
      reference: 'PathAnimator', url: 'https://www.pathanimator.com/',
      description: '几个转动的圆带着笔尖描出地图定位针。原站也能把你自己画的轮廓导出成 GIF。',
      direction: '把定位针动图放在第 2 页的观察记录旁，让笔尖逐渐描出轮廓。把地点、时间和观察结果留在左侧。'
    }
  ];

  function promptFor(template, effect) {
    const base = '请打开当前文件夹里的 ' + template + ' 和我的提纲。沿用模板的封面、内容页和结尾页版式，制作三页可编辑的 PPT。';
    if (!effect) {
      return base + '保留原模板，另存为“我的汇报.pptx”。核对提纲里的时间和记录，缺少的数据用“待补充”标记。';
    }
    return [
      base,
      '我选的网页参考是 ' + effect.reference + '（' + effect.url + '）。请把同一文件夹里的 ' + effect.file + ' 作为循环 GIF 图片嵌入 PPT。' + effect.direction,
      '标题、正文和数据保留为可编辑对象。核对提纲里的时间和记录，缺少的数据用“待补充”标记。另存为“我的汇报-' + effect.name + '.pptx”。'
    ].join('\n');
  }

  function mount(host, initial, writePrompt) {
    host.innerHTML = '<label class="motion-select">PPT 动效<select></select></label>' +
      '<figure class="motion-asset" hidden><img width="640" height="360" alt=""><figcaption>' +
      '<p></p><div><a class="motion-source" target="_blank" rel="noopener"></a>' +
      '<a class="motion-file"></a></div></figcaption></figure>';
    const select = host.querySelector('select');
    select.add(new Option('沿用模板', ''));
    for (const effect of effects) {
      select.add(new Option(effect.name + ' · ' + effect.placement, effect.id));
    }
    const figure = host.querySelector('figure');
    const preview = figure.querySelector('img');
    const reference = figure.querySelector('.motion-source');
    const asset = figure.querySelector('.motion-file');
    let template;

    function update() {
      const effect = effects.find(item => item.id === select.value);
      figure.hidden = !effect;
      if (effect) {
        const path = 'example/motion/' + effect.file;
        preview.src = path;
        preview.alt = effect.description.split('。')[0];
        figure.querySelector('p').textContent = effect.description;
        reference.href = effect.url;
        reference.textContent = '看 ' + effect.reference + ' 原作';
        asset.href = path;
        if (location.protocol === 'file:') {
          asset.target = '_blank';
          asset.rel = 'noopener';
          asset.textContent = '打开课堂 GIF 另存';
        } else {
          asset.download = effect.file;
          asset.textContent = '下载课堂 GIF';
        }
      } else {
        preview.removeAttribute('src');
      }
      writePrompt(promptFor(template, effect));
    }
    select.addEventListener('change', update);
    return filename => {
      template = filename;
      select.value = initial;
      update();
    };
  }

  window.pptMotion = {mount};
  const guide = document.getElementById('lesson-motion');
  if (guide) {
    const text = document.getElementById('lesson-ppt-prompt');
    const copy = text.closest('.prompt').querySelector('.copy');
    const setTemplate = mount(guide, 'net', prompt => {
      text.textContent = prompt;
      copy.textContent = '复制提示词';
    });
    setTemplate('field-notes.pptx');
  }
})();
