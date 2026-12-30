export const splash=`<div id="startup" role="status" aria-live="polite">
<style>
#startup{position:fixed;inset:0;z-index:9999;background:#1d222b;color:#aab7c9;display:grid;grid-template:39px 1fr 25px / 48px min(208px,22vw) 1fr min(280px,30vw);font:13px 'Segoe UI',sans-serif;user-select:none}
#startup *{box-sizing:border-box}
#startup .st-head,#startup .st-foot{grid-column:1/-1;background:#11151b;display:flex;align-items:center;padding:0 14px;gap:22px;font-size:12px}
#startup .st-head strong{font-size:15px;color:#e3ecfa}
#startup .st-head strong:before{content:"◩";color:#78bcff;margin-right:10px}
#startup .st-head span{position:absolute;left:34%;width:32%;border:1px solid #38404d;background:#222833;border-radius:5px;padding:5px 14px}
#startup .st-foot{background:#175da4;color:white}
#startup .st-rail{background:#12161d;text-align:center;white-space:pre-line;font:24px/46px 'Segoe MDL2 Assets'}
#startup aside{background:#191e26;border-inline:1px solid #12161d;line-height:30px}
#startup aside div{padding:2px 12px;letter-spacing:1px;font-size:11px;text-transform:uppercase}
#startup aside span{display:block;padding-left:22px}
#startup .st-sub{background:#222935;font-weight:600}
#startup .st-tab{background:#12161c;height:37px}
#startup .st-tab span{background:#1d222b;border-top:2px solid #56aaff;padding:9px 16px;display:inline-block}
#startup .st-tab span:before{content:"▦";margin-right:10px;color:#74bdff}
#startup .st-shade{position:absolute;inset:0;background:#090d1461;display:grid;place-items:center}
#startup .st-box{background:#202733;box-shadow:0 18px 52px #0006;border:1px solid #404c61;border-radius:9px;padding:24px 28px;width:min(350px,86vw)}
#startup .st-box strong{display:flex;align-items:center;gap:12px;color:#f3f7ff;font-size:18px;font-weight:600}
#startup .st-box svg{stroke:#7ec2ff;fill:none;stroke-width:1.6;stroke-linejoin:round}
#startup .st-line{height:3px;background:#384355;border-radius:4px;overflow:hidden;margin-top:18px}
#startup .st-line:after{content:"";display:block;width:42%;height:100%;background:#56adff;animation:st-progress 1.3s ease-in-out infinite alternate}
@keyframes st-progress{to{transform:translateX(140%)}}
#startup .st-text{margin-top:13px;color:#c0ccdc;line-height:1.55}
#startup button{background:#1764bd;color:white;border:0;padding:6px 14px;border-radius:4px;margin-top:12px;cursor:pointer}
@media(max-width:760px){#startup{grid-template-columns:44px 1fr}#startup aside,#startup .st-head span{display:none}}
@media(prefers-reduced-motion:reduce){#startup .st-line:after{animation:none;width:100%}}
</style>
<div class="st-head"><strong>OSTools</strong> Import　 Create <span>⌕　 Search library</span></div>
<div class="st-rail">&#xE8B7;
&#xE721;
&#xE734;
&#xE719;
&#xE898;</div>
<aside><div>Explorer</div><div class="st-sub">⌄　Workspace</div><span>○　All images</span><span>○　Pending</span><span>○　Too small</span><span>○　Review</span><span>○　Ready</span><div class="st-sub">⌄　Files</div></aside>
<div><div class="st-tab"><span>Image library</span></div></div>
<aside><div>Properties</div></aside>
<div class="st-foot">❯_　Output　　Local workspace</div>
<div class="st-shade"><div class="st-box"><strong><svg viewBox="0 0 24 24" width="25" height="25"><path d="M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M16 8h1"/></svg>OSTools</strong>
<div class="st-text">Opening your workspace…</div><div class="st-line"></div></div></div></div>`

