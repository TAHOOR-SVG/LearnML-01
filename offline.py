from pathlib import Path
import subprocess,re,base64
subprocess.run(['node_modules/.bin/esbuild','src/main.tsx','--bundle','--minify','--format=iife','--define:process.env.NODE_ENV="production"','--loader:.css=empty','--outfile=offline.js'],check=True)
p=Path('dist')
h=(p/'index.html').read_text()
css=next((p/'assets').glob('*.css')).read_text()
css=re.sub(r'url\(/assets/([^)]*woff2)\)',lambda m:'url(data:font/woff2;base64,'+base64.b64encode((p/'assets'/m[1]).read_bytes()).decode()+')',css)
h=re.sub('<script type="module".*?</script>|<link [^>]*href="/assets/.*?>','',h)
h=h.replace('</head>','<style>'+css+'</style></head>')
data=''.join('<script type="application/json" id="data-'+f.stem+'">'+f.read_text().replace('<',r'\u003c')+'</script>' for f in (p/'models').glob('*.json'))
js=Path('offline.js').read_text().replace('/models/MovieLens.txt','data:text/plain;base64,'+base64.b64encode((p/'models/MovieLens.txt').read_bytes()).decode()+'#')
h=h.replace('</body>',data+'<script>'+js.replace('</script',r'<\/script')+'</script></body>')
Path('../LearnML-Workshop.html').write_text(h+'<!-- '+Path('public/Manrope-LICENSE.txt').read_text()+' -->')
Path('offline.js').unlink()
