import {Link} from 'react-router-dom';
import {answers,instagram,pages} from './catalog';

export function Instagram() {
  return <a href={instagram} target="_blank" rel="noopener noreferrer" className="inline-flex items-center min-h-11 font-semibold text-sm text-[#5934d6] hover:underline">Instagram · @learnbit_official ↗</a>;
}

export function Answers({path}:{path:string}) {
  return <section className="max-w-4xl mx-auto my-9" aria-labelledby="answers-title">
    <h2 id="answers-title" className="text-3xl font-serif mb-4">{path==='/'?'Getting started with Learnbit':'Common questions'}</h2>
    <div className="rounded-2xl border border-[#E4E0F0] divide-y divide-[#E4E0F0] bg-white px-5">
      {answers[path].map(([q,a])=><details key={q}>
        <summary className="cursor-pointer py-4 font-semibold text-[#141329] marker:text-[#6842FA]">{q}</summary>
        <p className="pb-5 text-sm leading-6 text-[#494661] max-w-prose">{a}</p>
      </details>)}
    </div>
    {path==='/' && <>
      <nav aria-label="Machine learning guides" className="my-5 grid sm:grid-cols-2 gap-x-4">
        {Object.keys(answers).slice(1).map(key=><Link key={key} to={key} className="py-3 font-medium text-sm text-[#086B57] hover:underline">{pages[key][0].split(' | ')[0]} →</Link>)}
      </nav>
      <div className="md:hidden"><Instagram/></div>
    </>}
  </section>;
}
