import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import { pathToFileURL } from 'node:url';

test('independent asset comparisons, changelog links, offline delivery and phone layout', async ({
  page,
}, info) => {
  const output = info.outputPath('gallery');
  execFileSync(process.execPath, ['packages/workshop-tools/art/gallery/export.ts', output]);
  const html = readFileSync(`${output}/reviews/index.html`);
  expect(html.length).toBeLessThanOrEqual(600 * 1024);
  // Serve the generated file unchanged: Vite's dev client would add a script to static HTML.
  await page.route('**/asset-review.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: html }),
  );
  const emberwakeHtml = readFileSync(`${output}/reviews/emberwake.html`);
  expect(emberwakeHtml.length).toBeLessThanOrEqual(600 * 1024);
  await page.route('**/emberwake.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: emberwakeHtml }),
  );
  await page.route('**/index.html', (route) =>
    route.fulfill({ contentType: 'text/html', body: html }),
  );
  const external: string[] = [];
  const errors: string[] = [];
  page.on('request', (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== 'http://127.0.0.1:4173')
      external.push(request.url());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem('asset-review-save-sentinel', 'unchanged'));
  await page.goto('/asset-review.html');
  const saved = await page.evaluate(() => ({ ...localStorage }));
  await expect(page.getByRole('heading', { name: 'Latest changes', exact: true })).toBeVisible();
  const dates = await page
    .locator('time')
    .evaluateAll((times) => times.map((t) => t.getAttribute('datetime')!));
  expect(dates).toEqual([...dates].sort().reverse());
  for (const href of await page
    .locator('.change-links a[href^="#"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')!)))
    await expect(page.locator(href)).toHaveCount(1);
  const attack = page.locator('#asset-attack details');
  const block = page.locator('#asset-block details');
  await attack.locator('summary').focus();
  await page.keyboard.press('Enter');
  await block.locator('summary').click();
  await expect(attack).toHaveAttribute('open', '');
  await expect(block).toHaveAttribute('open', '');
  await attack.locator('summary').click();
  await expect(attack).not.toHaveAttribute('open', '');
  await expect(block).toHaveAttribute('open', '');
  const decoded: boolean[] = [];
  for (const image of await page.locator('img').all()) {
    // Retained history can put a lazy capture outside the initial preload distance.
    await image.scrollIntoViewIfNeeded();
    decoded.push(
      await image.evaluate(async (node) => {
        const img = node as HTMLImageElement;
        await img.decode();
        return img.naturalWidth > 0 && img.naturalHeight > 0;
      }),
    );
  }
  expect(decoded).toEqual(Array<boolean>(10).fill(true));
  const map = page.locator('#review-cartographer');
  await map.locator('summary').click();
  await expect(map).not.toHaveAttribute('open', '');
  await expect(page.locator('#review-hearth-shield')).toHaveAttribute('open', '');
  await expect(page.locator('#review-score')).toHaveAttribute('open', '');
  await expect(page.locator('#review-combat')).toHaveAttribute('open', '');
  await map.locator('summary').click();
  await expect(page.getByText('Local only · not submitted', { exact: true })).toBeVisible();
  const shield = page.locator('#review-hearth-shield');
  const score = page.locator('#review-score');
  await shield.locator('summary').click();
  await expect(shield).not.toHaveAttribute('open', '');
  await expect(score).toHaveAttribute('open', '');
  await expect(page.locator('#review-combat')).toHaveAttribute('open', '');
  await shield.locator('summary').click();
  await expect(shield.locator('.hearth-shield-break')).toHaveText('Shield broken');
  await score.locator('summary').click();
  await expect(score).not.toHaveAttribute('open', '');
  await expect(shield).toHaveAttribute('open', '');
  await expect(page.locator('#review-combat')).toHaveAttribute('open', '');
  await expect(block).toHaveAttribute('open', '');
  await score.locator('summary').click();
  await expect(score.locator('.score-source h3')).toHaveText('Spark');
  await expect(page.locator('script')).toHaveCount(0);
  await map.screenshot({ path: info.outputPath('gallery-cartographer-desktop.png') });
  await shield.screenshot({
    path: info.outputPath('gallery-shield-desktop.png'),
    animations: 'disabled',
  });
  await score.screenshot({
    path: info.outputPath('gallery-score-desktop.png'),
    animations: 'disabled',
  });
  await page.screenshot({ path: info.outputPath('gallery-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await map.screenshot({ path: info.outputPath('gallery-cartographer-phone.png') });
  await shield.screenshot({
    path: info.outputPath('gallery-shield-phone.png'),
    animations: 'disabled',
  });
  await score.screenshot({
    path: info.outputPath('gallery-score-phone.png'),
    animations: 'disabled',
  });
  await page.screenshot({ path: info.outputPath('gallery-phone.png'), fullPage: true });
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(saved);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
  // The portable delivery contains the same preserved, dated source history.
  expect(readFileSync(`${output}/reviews/CHANGELOG.json`, 'utf8')).toBe(
    readFileSync('packages/workshop-tools/art/gallery/reviews/CHANGELOG.json', 'utf8'),
  );
  expect(relative(process.cwd(), output)).not.toContain('..');
  await page
    .locator('#review-emberwake')
    .getByRole('link', { name: 'Open the Emberwake comparison' })
    .click();
  await expect(page.getByRole('heading', { name: 'Heroes and crypt silhouettes' })).toBeVisible();
  for (const image of await page.locator('img').all()) {
    await image.scrollIntoViewIfNeeded();
    expect(
      await image.evaluate(async (node) => {
        const img = node as HTMLImageElement;
        await img.decode();
        return img.naturalWidth > 0 && img.naturalHeight > 0;
      }),
    ).toBe(true);
  }
  expect(await page.locator('img').count()).toBe(4);
  const scenes = page.locator('details').first();
  await scenes.locator('summary').click();
  await expect(scenes).not.toHaveAttribute('open', '');
  await expect(page.locator('details').last()).toHaveAttribute('open', '');
  await scenes.locator('summary').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('gallery-emberwake-phone.png'), fullPage: true });
  await page.getByRole('link', { name: 'Return to the gallery changelog' }).click();
  await expect(page.getByRole('heading', { name: 'Latest changes', exact: true })).toBeVisible();
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(saved);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('per-game galleries preserve navigation, show current renderers and compare staged SVG candidates', async ({
  page,
}, info) => {
  const output = info.outputPath('per-game');
  execFileSync(process.execPath, ['packages/workshop-tools/art/gallery/export.ts', output]);
  const base = pathToFileURL(output + '/').href.replace(/\/$/, '');
  const errors: string[] = [];
  const external: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== 'http://127.0.0.1:4173')
      external.push(request.url());
  });
  await page.goto(`${base}/wip.html`);
  await expect(page.getByRole('heading', { name: 'WIP batches', exact: true })).toBeVisible();
  await expect(page.locator('#wip')).toBeVisible();
  await expect(page.locator('#current')).toBeHidden();
  await expect(
    page
      .locator('#batch-spire-defense-01')
      .getByText('Accepted · selected art installed', { exact: true }),
  ).toHaveCount(1);
  await expect(
    page
      .locator('#batch-hearth-small-units-02')
      .getByText('Generated · awaiting review', { exact: true }),
  ).toHaveCount(1);
  await expect(page.locator('#batch-hearth-refinement-04')).toHaveAttribute(
    'id',
    'batch-hearth-refinement-04',
  );
  const selectedStudy = page.locator('#batch-hearth-refinement-04 .packed-study');
  await expect(
    page.getByText('Selected · installed after refinement', { exact: true }),
  ).toBeVisible();
  await expect(selectedStudy.locator('.packed-grid > article')).toHaveCount(6);
  await expect(selectedStudy.locator('.packed-grid img[alt]:not([alt=""])')).toHaveCount(12);
  const histories = page.locator('details.batch-history');
  await expect(histories).toHaveCount(2);
  for (const history of await histories.all()) {
    await expect(history).not.toHaveAttribute('open', '');
    await history.locator(':scope > summary').click();
    await expect(history).toHaveAttribute('open', '');
  }
  await expect(
    page.getByRole('heading', {
      name: 'Batch 02 · Six small units, normal and Golden',
      exact: true,
    }),
  ).toBeVisible();
  const spireBatch = page.locator('#batch-spire-defense-01');
  const spireStudy = page.locator('#batch-spire-defense-01 .packed-study');
  const hearthStudy = page.locator('#batch-hearth-small-units-02 .packed-study');
  const effortStudy = page.locator('#batch-hearth-effort-03 .packed-study');
  await expect(
    page.getByText('Partial result · MAX request failed', { exact: true }),
  ).toBeVisible();
  await expect(effortStudy.locator('.unavailable-art')).toHaveCount(4);
  await expect(effortStudy.locator('.unavailable-art').first()).toContainText('No SVG returned');
  await expect(effortStudy.locator('.packed-grid img[alt]:not([alt=""])')).toHaveCount(9);

  await expect(spireStudy.locator('.packed-grid > article')).toHaveCount(3);
  await expect(spireStudy.locator('.packed-grid img[alt]:not([alt=""])')).toHaveCount(9);
  await expect(hearthStudy.locator('.packed-grid > article')).toHaveCount(6);
  await expect(hearthStudy.locator('.packed-grid img[alt]:not([alt=""])')).toHaveCount(24);
  await expect(spireBatch.locator('.packed-grid > article > h4')).toHaveText([
    'Metallicize',
    'Ghostly Armor',
    'Sentinel',
  ]);
  await expect(spireBatch.locator('.packed-grid img[alt]:not([alt=""])')).toHaveCount(9);
  for (const subject of await spireBatch.locator('.packed-grid > article').all())
    await expect(subject.locator('img[alt]:not([alt=""])')).toHaveCount(3);
  const effect = spireBatch.locator('.play-effect');
  await expect(effect.locator('img')).toHaveAttribute('src', /^data:image\/png;/);
  await effect.getByRole('button', { name: 'Play effect', exact: true }).click();
  await expect(effect.locator('img')).toHaveAttribute('src', /^data:image\/gif;/);
  await expect(effect.getByRole('status')).toContainText('Playing once');
  await effect.getByRole('button', { name: 'Show still', exact: true }).click();
  await expect(effect.locator('img')).toHaveAttribute('src', /^data:image\/png;/);
  await effect.getByRole('button', { name: 'Replay effect', exact: true }).click();
  await expect(effect.getByRole('status')).toContainText('Still frame');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(effect.getByRole('button', { name: 'Replay effect', exact: true })).toBeDisabled();
  await expect(effect.getByRole('status')).toContainText('reduced motion');
  await expect(effect.locator('img')).toHaveAttribute('src', /^data:image\/png;/);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const plan = spireBatch.locator('details').filter({
    has: page.locator('summary', { hasText: 'Request plan and acceptance checks' }),
  });
  await plan.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(plan.getByRole('heading', { name: 'One SVG request', exact: true })).toBeVisible();
  await expect(plan.getByRole('heading', { name: 'One GIF request', exact: true })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#batch-spire-defense-01 .retention-note')).toBeVisible();
  await page.locator('#wip img').evaluateAll(async (elements) => {
    await Promise.all(
      elements.map(async (element) => {
        const image = element as HTMLImageElement;
        image.loading = 'eager';
        await image.decode();
      }),
    );
  });
  await page.screenshot({ path: info.outputPath('wip-proposal-desktop.png'), fullPage: true });
  await selectedStudy.screenshot({ path: info.outputPath('selected-desktop.png') });
  await spireStudy.screenshot({ path: info.outputPath('packed-desktop.png') });
  await hearthStudy.screenshot({ path: info.outputPath('hearth-packed-desktop.png') });
  await effortStudy.screenshot({ path: info.outputPath('effort-desktop.png') });
  await page.goto(`${base}/index.html`);
  for (const [id, name] of [
    ['blindside', 'Blindside'],
    ['spire', 'Slay the Spire'],
    ['hearth', 'Last Hearth'],
    ['cartographer', 'Dungeon Cartographer'],
    ['emberwake', 'Emberwake'],
    ['night-passage', 'Night Passage'],
    ['scrapyard', 'Scrapyard'],
  ]) {
    await page
      .getByRole('navigation', { name: 'Game galleries' })
      .getByRole('link', { name, exact: true })
      .click();
    await expect(page).toHaveURL(`${base}/${id}.html`);
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
    await expect(page.locator('canvas')).toHaveCount(
      id === 'emberwake' ? 6 : id === 'night-passage' || id === 'scrapyard' ? 1 : 0,
    );
    for (const canvas of await page.locator('canvas').all()) {
      await expect(canvas).toHaveAttribute('data-ready', 'true');
      expect(
        await canvas.evaluate((element) => {
          const canvas = element as HTMLCanvasElement;
          const pixels = canvas
            .getContext('2d')!
            .getImageData(0, 0, canvas.width, canvas.height).data;
          return new Set(Array.from(pixels.filter((_, index) => index % 4 === 0))).size > 3;
        }),
      ).toBe(true);
    }
    await page.getByRole('link', { name: /Recent upgrades \(/ }).click();
    await expect(page.locator('#upgrades')).toBeVisible();
    await expect(page.locator('#current')).toBeHidden();
    const dates = await page
      .locator('#upgrades time')
      .evaluateAll((elements) => elements.map((element) => element.getAttribute('datetime')!));
    expect(dates).toEqual([...dates].sort().reverse());
    await page.getByRole('link', { name: /WIP \(/ }).click();
    await expect(page.locator('#wip .candidate')).not.toHaveCount(0);
  }
  await page.goto(`${base}/spire.html#candidates`);
  await expect(page.locator('#wip')).toBeVisible();
  await expect(page.locator('#wip .candidate')).toHaveCount(3);
  await expect(page.getByText('Installed · earlier trial retained', { exact: true })).toHaveCount(
    3,
  );
  await page.locator('#candidate-metallicize summary').click();
  for (const image of await page.locator('#wip img').all()) {
    await image.evaluate((element) => {
      (element as HTMLImageElement).loading = 'eager';
    });
    await expect(async () =>
      expect(
        await image.evaluate(async (element) => {
          const image = element as HTMLImageElement;
          await image.decode();
          return image.naturalWidth > 0;
        }),
      ).toBe(true),
    ).toPass();
  }
  await page.screenshot({ path: info.outputPath('spire-candidates-desktop.png'), fullPage: true });
  for (const id of ['metallicize', 'ghostlyArmor', 'sentinel'])
    await page
      .locator(`#candidate-${id} .comparisons`)
      .screenshot({ path: info.outputPath(`${id}-comparison.png`) });
  await page.getByRole('link', { name: 'Current assets', exact: true }).click();
  await page.getByLabel('Find an illustration').fill('sentinel');
  await expect(page.locator('.asset:visible')).toHaveCount(2);
  await page.getByRole('link', { name: /Recent upgrades \(/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Backflip+ gains a distinct flip silhouette' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Current assets', exact: true }).click();
  await expect(page.getByLabel('Find an illustration')).toHaveValue('sentinel');
  await expect(page.locator('.asset:visible')).toHaveCount(2);
  await page.goBack();
  await expect(page.locator('#upgrades')).toBeVisible();
  await page.getByRole('link', { name: 'Historical feedback comparisons', exact: true }).click();
  await expect(page).toHaveURL(`${base}/reviews/index.html`);
  await expect(page.getByRole('heading', { name: 'Latest changes', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Return to asset gallery', exact: true }).click();
  await expect(page).toHaveURL(`${base}/index.html#upgrades`);
  await page.goto(`${base}/spire.html#unknown`);
  await expect(page.locator('#current')).toBeVisible();
  for (const id of ['spire', 'cartographer', 'emberwake', 'scrapyard']) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${base}/${id}.html${id === 'spire' ? '#candidates' : ''}`);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.screenshot({ path: info.outputPath(`${id}-phone.png`), fullPage: true });
  }
  await page.goto(`${base}/wip.html`);
  await page.locator('#wip img').evaluateAll(async (elements) => {
    await Promise.all(
      elements.map(async (element) => {
        const image = element as HTMLImageElement;
        image.loading = 'eager';
        await image.decode();
      }),
    );
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('wip-proposal-phone.png'), fullPage: true });
  await selectedStudy.screenshot({ path: info.outputPath('selected-phone.png') });
  for (const history of await histories.all()) await history.locator(':scope > summary').click();
  await spireStudy.screenshot({ path: info.outputPath('packed-phone.png') });
  await hearthStudy.screenshot({ path: info.outputPath('hearth-packed-phone.png') });
  await effortStudy.screenshot({ path: info.outputPath('effort-phone.png') });
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null });
  });
  await page.goto(`${base}/emberwake.html`);
  await expect(page.getByText('Canvas 2D is unavailable.', { exact: true })).toHaveCount(6);
});

test('Scrapyard gallery isolates its four source families and filters the live suite', async ({
  page,
}, info) => {
  const output = info.outputPath('scrapyard-gallery');
  execFileSync(process.execPath, ['packages/workshop-tools/art/gallery/export.ts', output]);
  const base = pathToFileURL(output + '/').href.replace(/\/$/, '');
  const sources = {
    actors: ['survivor', 'drifter', 'runner', 'brute', 'spitter'],
    equipment: [
      'rivet-gun',
      'scattergun',
      'scrap-cannon',
      'hotter-rounds',
      'better-boots',
      'field-repair',
    ],
    combat: [
      'light-round',
      'heavy-round',
      'hostile-diamond',
      'scrap-pickup',
      'player-hit',
      'scrap-sparkle',
    ],
    arena: ['floor-tile', 'boundary-strip', 'corner-join'],
  };
  const errors: string[] = [];
  const external: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) external.push(request.url());
  });
  await page.goto(`${base}/wip.html`);
  // The combined view must contain both collections, with each source in its owning batch.
  for (const [family, ids] of Object.entries(sources)) {
    const batch = page.locator(`#batch-scrapyard-${family}`);
    await expect(batch).toBeVisible();
    await expect(batch.locator('.packed-grid > article > h4')).toHaveText(
      ids.map((id) => id.replaceAll('-', ' ')),
    );
    await expect(batch.locator('.packed-grid img[alt]:not([alt=""])')).toHaveCount(ids.length);
    expect(
      await batch
        .locator('.packed-grid .art-stage a')
        .evaluateAll((links) => links.map((link) => link.getAttribute('href'))),
    ).toEqual(ids.map((id) => `batches/scrapyard-${family}/${id}.svg`));
  }
  await page
    .getByRole('navigation', { name: 'Game galleries' })
    .getByRole('link', { name: 'Scrapyard', exact: true })
    .click();
  await expect(page).toHaveURL(`${base}/scrapyard.html`);
  await expect(page.locator('#current')).toBeVisible();
  await expect(page.locator('#current .asset')).toHaveCount(20);
  expect(
    await page
      .locator('#current .asset')
      .evaluateAll((cards) => cards.map((card) => card.getAttribute('href')).sort()),
  ).toEqual(
    Object.values(sources)
      .flat()
      .map((id) => `scrapyard/${id}.svg`)
      .sort(),
  );
  const collection = page.getByLabel('Collection', { exact: true });
  const search = page.getByLabel('Find an illustration');
  for (const [family, ids] of Object.entries(sources)) {
    await collection.selectOption(`Scrapyard · ${family}`);
    await expect(page.locator('.asset:visible')).toHaveCount(ids.length);
  }
  await collection.selectOption('Scrapyard · equipment');
  await search.fill('rivet');
  await expect(page.locator('.asset:visible')).toHaveAttribute('href', 'scrapyard/rivet-gun.svg');
  await page.getByRole('link', { name: /WIP \(/ }).click();
  await expect(page.locator('#wip')).toBeVisible();
  await expect(page.locator('#wip .batch-proposal')).toHaveCount(4);
  await expect(page.locator('#batch-spire-defense-01')).toHaveCount(0);
  await expect(page.locator('#wip .play-effect')).toHaveCount(0);
  await page.getByRole('link', { name: 'Current assets', exact: true }).click();
  await expect(collection).toHaveValue('Scrapyard · equipment');
  await expect(search).toHaveValue('rivet');
  await expect(page.locator('.asset:visible')).toHaveCount(1);
  await collection.selectOption('Scrapyard · combat');
  await expect(page.locator('.asset:visible')).toHaveCount(0);
  await expect(page.locator('#empty')).toBeVisible();
  await search.fill('');
  await expect(page.locator('.asset:visible')).toHaveCount(6);
  await collection.selectOption('');
  const decoded = await page.locator('#current .asset img').evaluateAll(async (images) =>
    Promise.all(
      images.map(async (element) => {
        const image = element as HTMLImageElement;
        image.loading = 'eager';
        await image.decode();
        return image.naturalWidth > 0 && image.naturalHeight > 0;
      }),
    ),
  );
  expect(decoded).toEqual(Array<boolean>(20).fill(true));
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('scrapyard-current-phone.png'), fullPage: true });
  await page.getByRole('link', { name: /WIP \(/ }).click();
  for (const family of Object.keys(sources))
    await page.locator(`#batch-scrapyard-${family} .packed-study`).screenshot({
      path: info.outputPath(`scrapyard-${family}-phone.png`),
    });
  await page
    .getByRole('navigation', { name: 'Game galleries' })
    .getByRole('link', { name: 'Slay the Spire', exact: true })
    .click();
  await page.getByRole('link', { name: /WIP \(/ }).click();
  await expect(page.locator('#wip .batch-proposal')).toHaveCount(1);
  await expect(page.locator('#batch-spire-defense-01 .packed-grid > article')).toHaveCount(3);
  await expect(page.locator('[id^="batch-scrapyard-"]')).toHaveCount(0);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('gallery image previews work inside an isolated document without sibling files', async ({
  page,
}, info) => {
  const output = info.outputPath('isolated-preview');
  execFileSync(process.execPath, ['packages/workshop-tools/art/gallery/export.ts', output]);
  const html = readFileSync(`${output}/index.html`, 'utf8');
  const manifest = JSON.parse(readFileSync(`${output}/manifest.json`, 'utf8')) as {
    file: string;
  }[];
  // Model a host that receives only the HTML, not its neighbouring export directory.
  await page.route('**/*', (route) => route.abort());
  // Give the sandbox a real parent site. Chrome can crash on srcdoc under about:blank.
  await page.route(
    '**/preview-host.html',
    (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<iframe title="Isolated gallery preview" sandbox="allow-scripts" style="width:100%;height:900px;border:0"></iframe>',
      }),
    { times: 1 },
  );
  await page.goto('/preview-host.html');
  await page.locator('iframe').evaluate((frame, source) => {
    (frame as HTMLIFrameElement).srcdoc = source;
  }, html);
  const preview = page.frameLocator('iframe');
  await expect(preview.getByRole('heading', { name: 'Current assets', exact: true })).toBeVisible();
  const failed = await preview
    .locator('img[alt="The Exordium"], img[alt="Pocket Change"]')
    .evaluateAll(async (elements) =>
      (
        await Promise.all(
          elements.map(async (element) => {
            const image = element as HTMLImageElement;
            image.loading = 'eager';
            try {
              await image.decode();
              return null;
            } catch {
              return image.alt;
            }
          }),
        )
      ).filter(Boolean),
    );
  expect(failed).toEqual([]);
  const allImages = await preview.locator('img').evaluateAll(async (elements) =>
    Promise.all(
      elements.map(async (element) => {
        const image = element as HTMLImageElement;
        image.loading = 'eager';
        try {
          await image.decode();
          return image.naturalWidth > 0;
        } catch {
          return false;
        }
      }),
    ),
  );
  expect(allImages.length).toBeGreaterThanOrEqual(manifest.length);
  expect(allImages.every(Boolean)).toBe(true);
  await preview
    .getByLabel('Collection', { exact: true })
    .selectOption('Last Hearth · Tavern spells');
  await expect(preview.locator('.asset:visible')).toHaveCount(8);
  await page.screenshot({ path: info.outputPath('isolated-tavern-spells.png') });
  await preview.getByRole('link', { name: /Recent upgrades \(/ }).click();
  await expect(preview.locator('#upgrades')).toBeVisible();
  await preview.getByRole('link', { name: /WIP \(/ }).click();
  await expect(preview.locator('#candidate-metallicize')).toBeVisible();
  await page.locator('iframe').evaluate(
    (frame, source) => {
      (frame as HTMLIFrameElement).srcdoc = source;
    },
    readFileSync(`${output}/wip.html`, 'utf8'),
  );
  await expect(preview.getByRole('heading', { name: 'WIP batches', exact: true })).toBeVisible();
  await expect(preview.locator('#wip')).toBeVisible();
  await expect(preview.locator('#current')).toBeHidden();
});
