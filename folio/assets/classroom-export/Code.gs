// Bound to a blank Google Sheet in the student's own school account.
// All source operations are read-only. Only new archive files are written.
const SUBJECTS = ['French', 'Economics', 'Business'];
const JOB_KEY = 'folio.classroom.export.v1';
const GOOGLE_MIME = 'application/vnd.google-apps.';
const EXPORT_AS = {
  document: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', '.docx'],
  spreadsheet: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', '.xlsx'],
  presentation: ['application/vnd.openxmlformats-officedocument.presentationml.presentation', '.pptx'],
  drawing: ['application/pdf', '.pdf']
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Folio').addItem('Classroom export', 'openFolio').addToUi();
}

function openFolio() {
  SpreadsheetApp.getUi().showSidebar(HtmlService.createHtmlOutput(SIDEBAR).setTitle('Folio Classroom export'));
}

function pageAll_(get, field, params) {
  const values = [];
  let token = '';
  do {
    const page = get(Object.assign({}, params, token ? {pageToken: token} : {}));
    values.push(...(page[field] || []));
    token = page.nextPageToken || '';
  } while (token);
  return values;
}

function courses_() {
  return pageAll_(p => Classroom.Courses.list(p), 'courses', {
    studentId: 'me', courseStates: ['ACTIVE', 'ARCHIVED'], pageSize: 100,
    fields: 'courses(id,name,section,courseState,alternateLink),nextPageToken'
  });
}

function choices() {
  const job = activeJob_();
  return {courses: courses_().map(c => ({id: c.id, name: c.name, section: c.section || '', state: c.courseState})),
    job: job ? report_(job) : null};
}

function activeJob_() {
  const text = PropertiesService.getUserProperties().getProperty(JOB_KEY);
  return text ? JSON.parse(text) : null;
}

function withLock_(fn) {
  const lock = LockService.getUserLock();
  lock.waitLock(12000);
  try {return fn();} finally {lock.releaseLock();}
}

function create_(metadata, blob) {
  return Drive.Files.create(metadata, blob || null, {ignoreDefaultVisibility: true, fields: 'id,name,webViewLink'});
}

function privateFolder_(id) {
  const f = Drive.Files.get(id, {fields:'ownedByMe,permissions(type,role)',supportsAllDrives:true});
  if (!f.ownedByMe || !f.permissions || !f.permissions.length ||
      f.permissions.some(p => p.type !== 'user' || p.role !== 'owner')) {
    throw Error('This export folder is shared or its privacy could not be verified. Keep the export folder private before continuing.');
  }
}

// The client selects existing enrolments and explicitly assigns their subject.
function startArchive(selection) {
  return withLock_(() => {
    const previous = activeJob_();
    if (previous && !previous.finished) return report_(previous);
    if (!Array.isArray(selection) || !selection.length) throw Error('Choose a class and its subject first.');
    const enrolled = new Map(courses_().map(c => [String(c.id), c]));
    const selected = new Set();
    const classes = selection.map(row => {
      const c = enrolled.get(String(row.id));
      if (!c || selected.has(c.id) || !SUBJECTS.includes(row.subject) ||
          !['','Year 12','Year 13','Years 12 and 13'].includes(row.year || '')) throw Error('Review your selected classes.');
      selected.add(c.id);
      return {id:c.id, name:[c.name, c.section].filter(Boolean).join(' · '), subject:row.subject,
        year:row.year || '', state:c.courseState, url:c.alternateLink || ''};
    });
    const date = new Date().toISOString();
    const root = create_({name:'Folio Classroom '+date.slice(0,19).replace(/:/g,'-'),mimeType:GOOGLE_MIME+'folder'});
    privateFolder_(root.id);
    const files = create_({name:'files',mimeType:GOOGLE_MIME+'folder',parents:[root.id]});
    privateFolder_(files.id);
    const archive = {schemaVersion:1, createdAt:date, updatedAt:date, classes, posts:[], coverage:[], status:'Collecting Classroom posts',
      _progress:{course:0,feed:0,token:'',teachers:[],topics:{},stage:'posts',pi:0,mi:0,copies:{}}};
    const manifest = create_({name:'archive.json',parents:[root.id]}, json_(archive));
    const job = {folder:root.id,files:files.id,index:manifest.id,url:root.webViewLink,finished:false,message:archive.status};
    saveJob_(job);
    return report_(job);
  });
}

function saveJob_(job) {
  PropertiesService.getUserProperties().setProperty(JOB_KEY, JSON.stringify(job));
}
function report_(job) {
  return {done:job.finished,message:job.message,url:job.url};
}
function json_(value) {
  return Utilities.newBlob(JSON.stringify(value), 'application/json', 'archive.json');
}

function fetchDrive_(id, suffix) {
  const url = 'https://www.googleapis.com/drive/v3/files/'+encodeURIComponent(id)+suffix;
  const response = UrlFetchApp.fetch(url, {headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true});
  const code = response.getResponseCode();
  if (code !== 200) {
    let details;
    try {details=JSON.parse(response.getContentText()).error.message;} catch(e) {}
    throw Error('Drive '+code+(details ? ' · '+details : ''));
  }
  return response;
}
function brief_(e) {return String(e.message || e).slice(0,280);}
function temporary_(e) {
  return /(?:429|50[0234]|quota|rate.?limit|too many times|internal error|temporar|timed? out|try again)/i.test(brief_(e));
}

const FEEDS = [
  {name:'Assignments',field:'courseWork',list:(id,p)=>Classroom.Courses.CourseWork.list(id,p)},
  {name:'Materials',field:'courseWorkMaterial',list:(id,p)=>Classroom.Courses.CourseWorkMaterials.list(id,p)},
  {name:'Announcements',field:'announcements',list:(id,p)=>Classroom.Courses.Announcements.list(id,p)}
];
function getContext_(archive, course) {
  const p = archive._progress;
  p.topics = {};
  p.teachers = [];
  try {
    pageAll_(opts=>Classroom.Courses.Topics.list(course.id,opts),'topic',{pageSize:100,fields:'topic(topicId,name),nextPageToken'})
      .forEach(t => {p.topics[t.topicId]=t.name;});
  } catch(e) {
    if (temporary_(e)) throw e;
    archive.coverage.push({courseId:course.id,section:'Topics',status:'Unavailable',detail:brief_(e)});
  }
  try {
    p.teachers = pageAll_(opts=>Classroom.Courses.Teachers.list(course.id,opts),'teachers',
      {pageSize:100,fields:'teachers(userId),nextPageToken'}).map(t => t.userId);
  } catch(e) {
    if (temporary_(e)) throw e;
    archive.coverage.push({courseId:course.id,section:'Teacher verification',status:'Unavailable',detail:brief_(e)});
  }
  p.ready = true;
}

function driveIdFromLink_(url) {
  const s = String(url || '');
  const match = s.match(/^https:\/\/(?:docs\.google\.com\/(?:document|spreadsheets|presentation|drawings)\/(?:u\/\d+\/)?d\/|drive\.google\.com\/(?:file\/d\/|drive\/(?:u\/\d+\/)?folders\/|open\?id=))([A-Za-z0-9_-]+)/i);
  return match ? match[1] : '';
}

function material_(m) {
  if (m.driveFile && m.driveFile.driveFile) {
    const d = m.driveFile.driveFile;
    return {title:d.title || 'Drive attachment',url:d.alternateLink || '',kind:'Drive file',driveFileId:d.id,status:'Pending'};
  }
  const x = m.youtubeVideo || m.link || m.form || m.gem || m.notebook || {};
  const url = x.alternateLink || x.formUrl || x.url || (m.youtubeVideo && x.id ? 'https://www.youtube.com/watch?v='+encodeURIComponent(x.id) : '');
  const kind = m.youtubeVideo ? 'YouTube' : m.form ? 'Form' : m.notebook ? 'NotebookLM' : m.gem ? 'Gem' : 'Link';
  const id = driveIdFromLink_(url);
  return {title:x.title || kind,url,kind:id?'Drive file':kind,driveFileId:id || undefined,
    status:id?'Pending':url?'Original link':'Original attachment unavailable'};
}

function nextPostPage_(archive) {
  const p=archive._progress, course=archive.classes[p.course];
  if (!course) {p.stage='files';return;}
  if (!p.ready) getContext_(archive,course);
  const feed=FEEDS[p.feed];
  const options={pageSize:60};
  if (p.token) options.pageToken=p.token;
  let next='', coverage=archive.coverage.find(x=>x.courseId===course.id && x.section===feed.name);
  if (!coverage) {coverage={courseId:course.id,section:feed.name,status:'In progress',posts:0,unverifiedAuthors:0};archive.coverage.push(coverage);}
  try {
    const page=feed.list(course.id,options);
    const known=new Set(archive.posts.map(post=>post.id));
    for (const raw of page[feed.field] || []) {
      if (p.feed===2 && !p.teachers.includes(raw.creatorUserId)) {coverage.unverifiedAuthors++;continue;}
      const id=[course.id,p.feed,raw.id].join('/');
      if (known.has(id)) continue;
      const body=raw.description || raw.text || '';
      const materials=(raw.materials || []).map(material_);
      // Inline school links can be the only copy of a handout.
      for (const link of body.match(/https?:\/\/[^\s<>"\]]+/g) || []) {
        const url=link.replace(/[),.;!?]+$/,'');
        if (!materials.some(a=>a.url===url)) materials.push(material_({link:{url,title:url}}));
      }
      archive.posts.push({id,courseId:course.id,title:raw.title || body.split(/\r?\n/)[0].slice(0,120) || 'Announcement',
        instructions:body,topic:p.topics[raw.topicId] || '',date:raw.creationTime || raw.updateTime || '',url:raw.alternateLink || '',
        kind:p.feed===2?'Announcement':p.feed===1?'Material':raw.workType==='ASSIGNMENT'?'Assignment':'Question',materials});
      coverage.posts++;
    }
    next=page.nextPageToken || '';
    if (!next) coverage.status='Read';
  } catch(e) {
    if (temporary_(e)) throw e;
    coverage.status='Incomplete';coverage.detail=brief_(e);
  }
  p.token=next;
  if (!next && ++p.feed===FEEDS.length) {p.feed=0;p.course++;p.ready=false;p.teachers=[];p.topics={};}
}

function safeName_(value) {
  return String(value||'Attachment').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/\s+/g,' ').replace(/^[. ]+|[. ]+$/g,'').slice(0,110) || 'Attachment';
}

function copyFile_(m, job, fileCache) {
  const source=m.driveFileId, f=Drive.Files.get(source,{supportsAllDrives:true,
    fields:'id,name,mimeType,webViewLink,size,capabilities(canCopy,canDownload),shortcutDetails(targetId)'});
  if (f.mimeType===GOOGLE_MIME+'shortcut') {
    return {status:'Original link · Drive shortcut'};
  }
  if (f.mimeType===GOOGLE_MIME+'folder') return {status:'Original link · shared folder'};
  if (!f.capabilities || !f.capabilities.canDownload) return {status:'Download restricted by source'};
  const native=f.mimeType.startsWith(GOOGLE_MIME);
  const format=native ? EXPORT_AS[f.mimeType.slice(GOOGLE_MIME.length)] : null;
  if (native && !format) return {status:'Original link · this Google file type has no supported export'};
  const name=source+'_'+safeName_(f.name)+(format?format[1]:'');
  if (fileCache.has(name)) return {path:'files/'+name,status:'Saved'};
  const metadata={name,parents:[job.files]};
  let copied=false;
  if (!native && f.capabilities.canCopy) {
    try {
      Drive.Files.copy(metadata,source,{ignoreDefaultVisibility:true,supportsAllDrives:true,fields:'id'});
      copied=true;
    } catch(e) {
      // If the app lacks source copy access, try the ordinary permitted download.
      // Other errors can be quota, transport or write failures and must remain visible.
      if (!/403|permission|authoriz|insufficient/i.test(brief_(e)) || temporary_(e)) throw e;
    }
  }
  if (!copied) {
    if (!native && Number(f.size)>48*1024*1024) return {status:'Original link · file exceeds the transfer limit'};
    const suffix=format ? '/export?mimeType='+encodeURIComponent(format[0]) : '?alt=media&supportsAllDrives=true';
    const blob=fetchDrive_(source,suffix).getBlob();
    create_(metadata,blob);
  }
  fileCache.add(name);
  return {path:'files/'+name,status:'Saved'};
}

function nextAttachment_(archive,job,fileCache) {
  const p=archive._progress;
  while (p.pi<archive.posts.length) {
    const materials=archive.posts[p.pi].materials;
    if (p.mi>=materials.length) {p.pi++;p.mi=0;continue;}
    const m=materials[p.mi];
    if (m.driveFileId && m.status==='Pending') {
      let result=p.copies[m.driveFileId];
      if (!result) {
        try {result=copyFile_(m,job,fileCache);}
        catch(e) {if (temporary_(e)) throw e;result={status:'Copy unavailable',detail:brief_(e)};}
        p.copies[m.driveFileId]=result;
      }
      Object.assign(m,result);
    }
    p.mi++;
    return;
  }
  p.stage='done';
}

// Repeated by the open sidebar, in finite resumable chunks. No trigger is installed.
function runChunk() {
  return withLock_(() => {
    const job=activeJob_();
    if (!job) throw Error('Choose your classes first.');
    if (job.finished) return report_(job);
    privateFolder_(job.folder);privateFolder_(job.files);
    const archive=JSON.parse(fetchDrive_(job.index,'?alt=media').getContentText('UTF-8'));
    if (!archive._progress && archive.finishedAt) {
      job.finished=true;job.message=archive.status;saveJob_(job);return report_(job);
    }
    const p=archive._progress, end=Date.now()+42000;
    let names=null;
    try {
      while (Date.now()<end && p.stage!=='done') {
        if (p.stage==='posts') {nextPostPage_(archive);continue;}
        if (!names) {
          names=new Set(pageAll_(opts=>Drive.Files.list(opts),'files',{q:"'"+job.files+"' in parents and trashed = false",
            pageSize:1000,fields:'files(name),nextPageToken'}).map(f=>f.name));
        }
        nextAttachment_(archive,job,names);
      }
    } finally {
      if (p.stage==='done') {
        const saved=archive.posts.flatMap(post=>post.materials).filter(m=>m.path).length;
        const gaps=archive.coverage.filter(c=>c.status!=='Read').length;
        const unverified=archive.coverage.reduce((n,c)=>n+(c.unverifiedAuthors||0),0);
        const uncopied=archive.posts.flatMap(post=>post.materials).filter(m=>m.driveFileId&&!m.path).length;
        archive.status='Finished · '+archive.posts.length+' posts · '+saved+' saved file references · '+uncopied+' Drive attachments without a copy · '+gaps+' incomplete sections · '+unverified+' unverified-author stream posts omitted.';
        archive.finishedAt=new Date().toISOString();delete archive._progress;
      } else {
        archive.status=p.stage==='posts'?'Reading class '+Math.min(p.course+1,archive.classes.length)+' of '+archive.classes.length+' · '+archive.posts.length+' posts collected':
          'Saving attachments · post '+Math.min(p.pi+1,archive.posts.length)+' of '+archive.posts.length;
      }
      archive.updatedAt=new Date().toISOString();
      Drive.Files.update({},job.index,json_(archive),{fields:'id'});
      job.finished=p.stage==='done';job.message=archive.status;saveJob_(job);
    }
    return report_(job);
  });
}

const SIDEBAR=`<!doctype html><html><head><base target="_blank"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
body{font:15px/1.5 system-ui,sans-serif;color:#30293d;margin:15px}h2{font-size:20px;line-height:1.2}
section{padding:10px 0;border-bottom:1px solid #ddd}label{display:block;font-weight:600}
select{max-width:100%;margin:5px 3px 4px 0;font:inherit}button{background:#554278;border:0;color:white;padding:10px 14px;border-radius:7px;cursor:pointer;font:inherit;margin:7px 4px 0 0}
button:disabled{opacity:.55;cursor:default}#status{overflow-wrap:anywhere}a{color:#513273}
</style></head><body><h2>Classroom export</h2><p>Select the classes you studied and their subjects. Include archived classes if they belong to your A-levels.</p><div id="list"></div>
<button id="start" disabled>Start export</button><button id="resume" hidden>Resume export</button>
<p id="status" role="status">Reading active and archived classes…</p><p><a id="folder" hidden rel="noopener">Open archive in Drive</a></p>
<script>
const list=document.querySelector('#list'),status=document.querySelector('#status'),start=document.querySelector('#start'),
 resume=document.querySelector('#resume'),folder=document.querySelector('#folder');let selections=[],busy=false;
function select(values,label){const el=document.createElement('select');el.setAttribute('aria-label',label);
 for(const [value,title] of values){const o=document.createElement('option');o.value=value;o.textContent=title;el.append(o);}return el;}
function fail(err){busy=false;const reason=String(err.message||err);
 const hint=/permission|authoriz|scope|disabled|blocked|forbidden/i.test(reason)?' Check that you opened the new sheet under your school account, saved the supplied manifest and approved the requested read permissions. Your school may restrict these services.':'';
 status.textContent=reason+hint;if(!folder.hidden){resume.hidden=false;resume.disabled=false;}else start.disabled=!selections.length;}
function report(r){status.textContent=r.message;folder.href=r.url;folder.hidden=false;resume.hidden=r.done;start.disabled=!r.done;
 if(r.done){busy=false;start.textContent='Start a new export';}return r;}
function step(){busy=true;resume.disabled=true;google.script.run.withFailureHandler(fail).withSuccessHandler(r=>{
 report(r);if(!r.done)window.setTimeout(step,250);}).runChunk();}
resume.onclick=()=>{if(!busy)step();};
start.onclick=()=>{if(busy)return;const picked=selections.filter(x=>x.check.checked).map(x=>({id:x.id,subject:x.subject.value,year:x.year.value}));
 if(!picked.length||picked.some(x=>!x.subject)){status.textContent='Choose a class and its subject.';return;}
 busy=true;start.disabled=true;status.textContent='Creating your private folder…';
 google.script.run.withFailureHandler(fail).withSuccessHandler(r=>{report(r);if(!r.done)step();}).startArchive(picked);};
google.script.run.withFailureHandler(fail).withSuccessHandler(data=>{
 for(const c of data.courses){const section=document.createElement('section'), label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';
 label.append(check,document.createTextNode(' '+[c.name,c.section].filter(Boolean).join(' · ')+(c.state==='ARCHIVED'?' (archived)':'')));
 const subject=select([['','Choose subject'],['French','French'],['Economics','Economics'],['Business','Business']],'Subject for '+c.name);
 const year=select([['','Year unspecified'],['Year 12','Year 12'],['Year 13','Year 13'],['Years 12 and 13','Years 12 and 13']],'Year for '+c.name);
 const raw=c.name+' '+c.section;for(const value of ['French','Economics','Business'])if(raw.toLowerCase().includes(value.toLowerCase()))subject.value=value;
 section.append(label,subject,year);list.append(section);selections.push({id:c.id,check,subject,year});}
 start.disabled=!selections.length;status.textContent=selections.length?'Ready to choose classes.':'No enrolled active or archived classes found.';
 if(data.job)report(data.job);}).choices();
</script></body></html>`;
