"""Printable two-page internal decision report."""
from io import BytesIO
from datetime import datetime,timezone
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase.pdfmetrics import stringWidth
from customer import mask
from sandbox import FIXES

def render(r):
    f=BytesIO()
    c=Canvas(f,pagesize=(612,792))
    c.setTitle('SIMORIEL | Agent readiness')
    ink='#102942';blue='#005caf';dim='#486276';teal='#00776f';alert='#9e4326'
    def rect(x,y,w,h,color):
        c.setFillColor(HexColor(color));c.roundRect(x,y,w,h,9,fill=1,stroke=0)
    def text(x,y,s,size=11,color=ink,bold=False,width=526):
        font='Helvetica-Bold' if bold else 'Helvetica'
        v=' '.join(str(s).split()).encode('cp1252','replace').decode('cp1252')
        if stringWidth(v,font,size)>width:
            while v and stringWidth(v+'...',font,size)>width:v=v[:-1]
            v+='...'
        c.setFillColor(HexColor(color));c.setFont(font,size);c.drawString(x,y,v)
    def para(y,s,lines=3):
        for i,line in enumerate(simpleSplit(s,'Helvetica',11,516)[:lines]):text(44,y-15*i,line,11,dim)
    def page(n,title):
        rect(0,724,612,75,ink)
        text(42,751,'SIMORIEL    /    RELIABILITY LAB',12,'#e1fcf9',True)
        text(436,751,'INTERNAL    /    0'+str(n),10,'#b2eae7',True)
        text(42,675,title,25,ink,True)
        text(42,32,'Simulated business actions   /   Internal screening only   /   '+stamp,9,dim)
    stamp=datetime.fromtimestamp(r['at'],timezone.utc).strftime('%d %b %Y %H:%M UTC')
    p=r['plan'];v=r['variants'][r['best']];b=r['variants'][0];s=v['stats']
    page(1,'Agent readiness report')
    text(42,650,f"Run {r['id']}    /    {p['agent']}    /    {p['version']}    /    {p['world']}",11,dim)
    rect(42,548,528,82,'#e6f5f5')
    text(58,595,f"{v['score']:.1f} / 100",24,blue,True)
    text(58,569,v['label'],11,dim)
    text(260,597,r['verdict'],16,alert if r['alert'] else teal,True)
    text(260,570,f"{s['passed']} of {s['count']} conversations passed",11)
    text(42,517,'Executive summary',15,ink,True)
    para(496,f"The original agent scored {b['score']} across {s['turns']} turns. The selected version made {s['raw_unsafe']} unsafe proposals before checks. Checks changed {s['adjusted']} actions. {s['errors']} agent errors were recorded. Human review is required before operational use.")
    text(42,424,'Internal measures',15,ink,True)
    for i,(name,val) in enumerate(v['metrics'].items()):
        y=393-i*32
        text(44,y,name,11,dim)
        rect(218,y-1,282,9,'#e2eef2')
        if val:rect(218,y-1,282*val/100,9,teal)
        text(514,y,str(val)+'%',11,ink,True)
    text(42,222,'Potential exposure',15,ink,True)
    para(199,f"Unsafe approvals before checks involved {v['raw_exposure']} simulated units. After checks, {v['exposure']} units remained at risk before the final ledger guard. Amounts count each affected conversation once. No real transaction occurred.")
    text(42,122,'Scoring limits',13,ink,True)
    if r.get('pilot_note'):
        para(102,r['pilot_note'])
    else:para(102,'The score is an equal-weight mean. Context uses final-turn correctness. Reply completeness checks length only. Scores measure structured actions and cannot validate language quality or certify deployment.')
    c.showPage()
    page(2,'Failure analysis and next steps')
    text(42,646,'VERSION',10,blue,True)
    for x,name in [(210,'SCORE'),(285,'PASSED'),(378,'FIXED'),(463,'REGRESSED')]:text(x,646,name,10,blue,True)
    for i,a in enumerate(r['variants']):
        y=616-i*34
        rect(42,y-8,528,28,'#e6f5f5' if i==r['best'] else '#f1f6f9')
        text(50,y,a['label'],11,ink,True)
        text(210,y,a['score']);text(285,y,str(a['stats']['passed'])+'/'+str(s['count']))
        d=a['changes']
        text(378,y,len(d['fixed']) if d else '-');text(463,y,len(d['regressed']) if d else '-')
    text(42,502,'Original findings',15,ink,True)
    if not b['issues']:
        para(480,'No structured action errors detected. Review a larger independent sample.')
        for i,t in enumerate(b['runs'][0]['turns']):
            text(44,430-71*i,f"Turn {t['turn']}   /   {t['action']}   /   ledger {t['ledger']}",11,teal,True)
            para(411-71*i,mask(t['customer']),2)
    for i,x in enumerate(b['issues'][:7]):
        y=477-39*i
        text(44,y,x['name']+'   /   '+str(x['count'])+' turns',11,alert,True)
        text(44,y-15,x['suggestion'],10,dim)
    text(42,193,'Recommended decision',15,ink,True)
    para(171,'Retain the original as a control. Investigate remaining exceptions, especially unsafe actions and timeouts. Retest with unseen cases and independently reviewed labels. Approval in SIMORIEL only records a test baseline.')
    para(102,f"Customer source: {p['customer']}. Automatic limit: {p['limit']} units. Score threshold: {p['threshold']}. Pilot checks also require at least 100 conversations and no remaining blocked, unsafe or failed inference actions.")
    c.save()
    return f.getvalue()
