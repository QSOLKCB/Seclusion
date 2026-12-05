"""Operate the public Foundry II forms for reproducible creator acceptance."""
class Studio:
    def __init__(self, page, base):
        self.page=page
        page.goto(base+'foundry/studio.html')
        page.locator('#scene-canvas').wait_for()

    def tab(self, name):
        self.page.click('[data-tab="'+name+'"]')

    def fill(self, name, value):
        self.page.fill('#'+name,str(value))

    def choose(self, name, value):
        self.page.select_option('#'+name,value)

    def click(self, name):
        self.page.click('#'+name)

    def identity(self, key, title, description):
        self.tab('campaign')
        for name,value in [('campaign-id',key),('campaign-title',title),('campaign-description',description)]:
            self.fill(name,value)
        self.click('save-meta')

    def contact(self, key, name, role, bio):
        self.tab('campaign')
        for prop,value in [('id',key),('name',name),('role',role),('bio',bio)]:
            self.fill('contact-'+prop,value)
        self.click('save-contact')

    def add_chapter(self, key, title):
        self.tab('campaign')
        self.fill('new-chapter-id',key);self.fill('new-chapter-title',title);self.click('add-chapter')
        assert self.page.input_value('#chapters')==key

    def assignment(self, key, title, contact, briefing, debrief, requires=(), endings=None, optional=False, new=False):
        self.tab('campaign')
        if new:
            self.fill('new-operation-id',key);self.click('add-operation')
        self.choose('operation-choice',key)
        self.choose('op-chapter',self.page.input_value('#chapters'))
        self.choose('op-contact',contact);self.choose('op-optional','optional' if optional else 'mandatory')
        self.fill('op-title',title);self.fill('op-briefing',briefing);self.fill('op-debrief',debrief)
        self.fill('op-requires',', '.join(requires))
        for faction in ('guild','circuit'):
            self.fill('op-ending-'+faction,(endings or {}).get(faction,''))
        self.click('save-operation')

    def cursor(self,x,z):
        self.fill('scene-cursor-x',x);self.fill('scene-cursor-z',z)
        self.page.locator('#scene-cursor-z').press('Tab')

    def create_site(self,key,kind,label,x,z,altitude=None):
        self.tab('scene');self.cursor(x,z)
        self.choose('scene-kind','site/'+kind);self.fill('scene-new-object-id',key);self.click('scene-create')
        self.fill('scene-label',label)
        if altitude is not None:self.fill('scene-altitude',altitude)
        self.click('scene-apply')

    def place_prop(self,key,preset,x,z):
        self.tab('scene');self.choose('scene-preset','prop/'+preset)
        self.fill('scene-new-asset-id',key);self.click('scene-new-asset')
        self.cursor(x,z);self.click('scene-place-asset')

    def graph(self, nodes):
        self.tab('mission')
        # Empty the template graph through the same accessible row controls used by a creator.
        while self.page.locator('#node-list li').count():
            self.click('delete-node')
        for row in nodes:
            self.fill('new-node-id',row['id']);self.choose('new-node-op',row['op']);self.click('add-node')
        for row in nodes:
            self.click('select-node-'+row['id'])
            for key,value in row.items():
                if key in ('id','op'):continue
                if key in ('site','next','mode','yes','no','faction','guild','circuit'):self.choose('node-'+key,value)
                else:self.fill('node-'+key,value)
            self.click('save-node')
        self.choose('graph-start',nodes[0]['id']);self.click('set-start')

    def export(self,path):
        self.click('validate')
        status=self.page.locator('#status')
        assert status.inner_text().startswith('Validated '),status.inner_text()
        with self.page.expect_download() as transfer:self.click('export-pack')
        transfer.value.save_as(path)
        return path.read_text()
