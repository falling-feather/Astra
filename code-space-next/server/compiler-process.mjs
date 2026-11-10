import { compileC } from '../src/runtime/c-runner.ts';
import { compileCpp } from '../src/runtime/cpp-runner.ts';
import { instrument } from '../src/runtime/instrument.ts';

const compilerUrl = new URL('../compiler/bundle.mjs', import.meta.url).href;
const { runClang } = await import(compilerUrl);

process.on('message', async ({ language, code }) => {
  try {
    const program =
      language === 'c'
        ? await compileC(code, runClang)
        : await compileCpp({ code, prepared: instrument('cpp', code).code }, runClang);
    process.send({ program });
  } catch (error) {
    process.send({ error: (error instanceof Error ? error.message : String(error)).slice(0, 18000) });
  }
});

process.on('disconnect', () => process.exit(0));
