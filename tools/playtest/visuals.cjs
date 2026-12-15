module.exports = async page => {
  for (const [width, height] of [[390, 844], [844, 390]]) {
    await page.setViewport({ width, height, hasTouch: true, deviceScaleFactor: 1 });
    await page.evaluate(async () => {
      for (const id of ['gala', 'grid', 'tenement']) {
        HP.profile.mission = id;
        HP.go('brief');
        const bg = document.querySelector('#scr-brief .bg');
        const url = bg.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)[1];
        const art = new Image();
        art.src = url;
        await art.decode();
        if (!url.endsWith('/c_' + id + '.jpg') || art.naturalWidth < 1000)
          throw Error(id + ' briefing art missing');
      }
      const bounds = sel => document.querySelector(sel).getBoundingClientRect();
      const objectives = bounds('#br-obj'), title = bounds('#br-name');
      const actions=bounds('#scr-brief > .row');
      if (innerHeight > innerWidth && (objectives.bottom > actions.top+1 || objectives.top < title.bottom-1))
        throw Error('Portrait objectives overlap briefing controls');
      if (innerWidth > innerHeight && objectives.left < title.right && objectives.top < title.bottom)
        throw Error('Landscape briefing columns overlap');
      for (const id of HP.CAMPAIGN) {
        HP.profile.mission = id; HP.go('brief');
        const deploy = bounds('#scr-brief [data-go="play"]');
        if (innerWidth > innerHeight && (deploy.top < 0 || deploy.bottom > innerHeight + 1))
          throw Error(id + ' deploy control outside landscape viewport');
      }
      HP.go('safe');
      document.querySelector('[data-sf="tab:ops"]').click();
      await new Promise(requestAnimationFrame);
      for (const card of document.querySelectorAll('#sf-body [data-sf^="op:"]')) {
        if (card.querySelectorAll('.pz-contract-plan').length !== 1) throw Error('Missing insertion plan on ' + card.dataset.sf);
      }
      if (document.querySelectorAll('#sf-body .pz-contract-plan').length !== HP.CAMPAIGN.length) throw Error('Missing contract cards');
      const story = HP.story;
      story.cs.play([story.scene('pre', 'prologue')]);
      story.cs.all();
      const panels = [...document.querySelectorAll('#cs-page .cs-p.on')];
      if (panels.length < 2 || panels.some(p => p.clientWidth < 60 || p.clientHeight < 50))
        throw Error('Missing comic panels');
      if (innerHeight > innerWidth) {
        const page = bounds('#cs-page'), last = panels[panels.length - 1].getBoundingClientRect();
        if (last.bottom > page.bottom + 3 || last.width < page.width * .9)
          throw Error('Portrait comic panel hidden');
      }
      story.cs.close();
    });
  }
};
