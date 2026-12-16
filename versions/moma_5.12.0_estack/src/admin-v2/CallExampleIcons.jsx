import openai from './model-icons/openai.svg';
import anthropic from './model-icons/anthropic.svg';
import gemini from './model-icons/gemini-color.svg';
import cohere from './model-icons/cohere-color.svg';
import volcengine from './model-icons/volcengine-color.svg';
import alibaba from './model-icons/alibabacloud-color.svg';
import minimax from './model-icons/minimax-color.svg';
import ecloud from './ecloud.svg';
import python from './language-icons/python.svg';
import go from './language-icons/go.svg';
import java from './language-icons/java.svg';
import node from './language-icons/node.svg';
import csharp from './language-icons/csharp.svg';
import php from './language-icons/php.svg';
import ruby from './language-icons/ruby.svg';
import rust from './language-icons/rust.svg';
import swift from './language-icons/swift.svg';

const brands = [
  ['OpenAI', openai], ['Anthropic', anthropic], ['Google Gemini', gemini], ['Cohere', cohere],
  ['Volcengine Ark', volcengine], ['DashScope', alibaba], ['MiniMax', minimax],
];

const languages = new Map([
  ['Python', python], ['Golang', go], ['Java', java], ['Node.js', node], ['C#（.NET）', csharp],
  ['PHP', php], ['Ruby', ruby], ['Rust', rust], ['Swift', swift],
]);

const paths = {
  link: 'M10 13a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 4.3l-1.7 1.8m2.7 4.9a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.7-1.8',
  model: 'm12 3 8 4.5v9L12 21l-8-4.5v-9L12 3zm-8 4.5 8 4.5 8-4.5M12 12v9',
  copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  edit: 'm14 5 5 5M4 20l4.8-1 11-11a2 2 0 0 0-3-3l-11 11L4 20z',
  add: 'M12 5v14M5 12h14',
  chevron: 'm9 6 6 6-6 6',
  terminal: 'm4 7 5 5-5 5m8 0h8',
};

export function ExampleIcon({ name, size = 16, className }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>;
}

export function FormatIcon({ name }) {
  const brand = brands.find(([prefix]) => name.startsWith(prefix + ' '));
  return <img className="call-example-format-icon" src={brand?.[1] ?? ecloud} alt="" width="16" height="16"/>;
}

export function LanguageIcon({ language }) {
  return language === 'cURL' ? <ExampleIcon name="terminal"/>
    : <img src={languages.get(language)} alt="" width="16" height="16"/>;
}
