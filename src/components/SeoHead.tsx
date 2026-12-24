import {useEffect} from 'react';
import {useLocation} from 'react-router-dom';
import {metadata} from '../seo/catalog';

export function SeoHead() {
  const {pathname}=useLocation();
  useEffect(()=>{
    const data=metadata(pathname);
    document.head.querySelectorAll('[data-lb-seo]').forEach(el=>el.remove());
    function add(node:HTMLElement) {
      node.dataset.lbSeo='';
      document.head.appendChild(node);
    }
    if(data) {
      document.title=data.title;
      add(Object.assign(document.createElement('link'),{rel:'canonical',href:data.url}));
      add(Object.assign(document.createElement('script'),{type:'application/ld+json',textContent:data.json}));
    }
    for(const [key,content] of Object.entries(data?.tags ?? {robots:'noindex, nofollow'})){
      const tag=document.createElement('meta');
      tag.setAttribute(key.startsWith('og:')?'property':'name',key);
      tag.content=content;
      add(tag);
    }
    return ()=>{document.title='Learnbit';};
  },[pathname]);
  return null;
}
