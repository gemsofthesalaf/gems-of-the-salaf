// Layout-only sample records for the local harness. Every name and passage is
// placeholder text (Lorem ipsum / Arabic filler) and is never attributed to a real person.

const en = [
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
  'Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
  'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.',
  'Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum. Curabitur pretium tincidunt lacus, nulla gravida orci a odio. Nullam varius, turpis et commodo pharetra, est eros bibendum elit, nec luctus magna felis sollicitudin mauris. Integer in mauris eu nibh euismod gravida.',
  'Praesent dapibus, neque id cursus faucibus, tortor neque egestas augue, eu vulputate magna eros eu erat.',
  'Aliquam erat volutpat. Nam dui mi, tincidunt quis, accumsan porttitor, facilisis luctus, metus. Phasellus ultrices nulla quis nibh.',
]
const ar = [
  'لوريم إيبسوم هو ببساطة نص شكلي يستخدم في صناعات المطابع ودور النشر.',
  'هناك حقيقة مثبتة منذ زمن طويل وهي أن المحتوى المقروء لصفحة ما سيلهي القارئ عن التركيز على الشكل الخارجي للنص أو شكل توضع الفقرات في الصفحة التي يقرأها.',
  'هذا النص هو مثال لنص يمكن أن يستبدل في نفس المساحة، لقد تم توليد هذا النص من مولد النص العربى.',
  'إذا كنت تحتاج إلى عدد أكبر من الفقرات يتيح لك مولد النص العربى زيادة عدد الفقرات كما تريد، النص لن يبدو مقسما ولا يحوي أخطاء لغوية، مولد النص العربى مفيد لمصممي المواقع على وجه الخصوص، حيث يحتاج العميل فى كثير من الأحيان أن يطلع على صورة حقيقية لتصميم الموقع.',
  'ومن هنا وجب على المصمم أن يضع نصوصا مؤقتة على التصميم ليظهر للعميل الشكل كاملاً.',
  'دور مولد النص العربى أن يوفر على المصمم عناء البحث عن نص بديل لا علاقة له بالموضوع.',
]

const q = (s) => `'${String(s).replace(/'/g, "''")}'`

export function sampleSeedSql() {
  const scholars = [
    ['sample-scholar-a', 'Sample Scholar Alpha', 'العالم التجريبي الأول', '100 AH / 718 CE', 'Placeholder biography. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.'],
    ['sample-scholar-b', 'Sample Scholar Beta', 'العالم التجريبي الثاني', '200 AH', null],
    ['sample-scholar-c', 'Sample Scholar Gamma with a Longer Name', 'العالم التجريبي الثالث', null, null],
    ['sample-scholar-d', 'Sample Scholar Delta', null, '300 AH / 912 CE', null],
    ['sample-scholar-e', 'Sample Scholar Epsilon', 'العالم التجريبي الخامس', '400 AH', null],
    ['sample-scholar-f', 'Sample Scholar Zeta', 'العالم التجريبي السادس', null, null],
  ]
  const categories = [
    ['sample-topic-1', 'Sample Topic One', 'الموضوع الأول', 'Placeholder category description.'],
    ['sample-topic-2', 'Sample Topic Two', 'الموضوع الثاني', null],
    ['sample-topic-3', 'Sample Topic Three', null, null],
    ['sample-topic-4', 'Sample Topic Four', 'الموضوع الرابع', null],
    ['sample-topic-5', 'Sample Topic Five', 'الموضوع الخامس', null],
  ]
  const sources = [
    ['sample-book-1', 'Sample Book One', 'الكتاب التجريبي الأول', 'Sample Author', 'Second edition'],
    ['sample-book-2', 'Sample Book Two: A Rather Long Placeholder Title for Wrapping', 'الكتاب التجريبي الثاني', null, null],
    ['sample-book-3', 'Sample Book Three', null, 'Another Sample Author', null],
    ['sample-book-4', 'Sample Book Four', 'الكتاب التجريبي الرابع', null, null],
  ]
  const translators = [['sample-translator-1', 'Sample Translator One'], ['sample-translator-2', 'Sample Translator Two']]
  const tags = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta']

  const sql = []
  sql.push(`INSERT INTO scholars(slug,english_name,arabic_name,death_year,biography) VALUES ${scholars.map((s) => `(${s.map((v) => v == null ? 'NULL' : q(v)).join(',')})`).join(',')};`)
  sql.push(`INSERT INTO categories(slug,name,arabic_name,description,sort_order) VALUES ${categories.map((c, i) => `(${c.map((v) => v == null ? 'NULL' : q(v)).join(',')},${i})`).join(',')};`)
  sql.push(`INSERT INTO sources(slug,title,arabic_title,author,edition) VALUES ${sources.map((s) => `(${s.map((v) => v == null ? 'NULL' : q(v)).join(',')})`).join(',')};`)
  sql.push(`INSERT INTO translators(slug,name) VALUES ${translators.map((t) => `(${q(t[0])},${q(t[1])})`).join(',')};`)
  sql.push(`INSERT INTO tags(slug,name) VALUES ${tags.map((t) => `(${q('sample-' + t)},${q('sample ' + t)})`).join(',')};`)

  for (let n = 1; n <= 30; n += 1) {
    const scholar = scholars[n % scholars.length][0]
    const source = n % 5 === 0 ? null : sources[n % sources.length][0]
    const translator = n % 4 === 0 ? null : translators[n % 2][0]
    const arabic = ar[n % ar.length]
    const english = `Sample ${n}. ${en[n % en.length]}`
    const book = source ? null : (n % 10 === 0 ? 'Sample free-text book reference' : null)
    sql.push(`INSERT INTO quotes(slug,english_text,arabic_text,scholar_id,source_id,translator_id,status,featured,book,volume,page,published_at)
      SELECT ${q('sample-quote-' + n)},${q(english)},${arabic ? q(arabic) : 'NULL'},s.id,
        ${source ? `(SELECT id FROM sources WHERE slug=${q(source)})` : 'NULL'},
        ${translator ? `(SELECT id FROM translators WHERE slug=${q(translator)})` : 'NULL'},
        'published',${n === 3},${book ? q(book) : 'NULL'},${n % 3 === 0 ? q(String(n % 4 + 1)) : 'NULL'},${n % 2 === 0 ? q(String(n * 7)) : 'NULL'},
        now() - (${n} || ' days')::interval
      FROM scholars s WHERE s.slug=${q(scholar)};`)
    sql.push(`INSERT INTO quote_categories SELECT q.id,c.id FROM quotes q, categories c WHERE q.slug=${q('sample-quote-' + n)} AND c.slug IN (${q(categories[n % 5][0])},${q(categories[(n + 2) % 5][0])});`)
    sql.push(`INSERT INTO quote_tags SELECT q.id,t.id FROM quotes q, tags t WHERE q.slug=${q('sample-quote-' + n)} AND t.slug IN (${q('sample-' + tags[n % 8])},${q('sample-' + tags[(n + 3) % 8])});`)
  }
  sql.push(`INSERT INTO quotes(slug,english_text,scholar_id,status) SELECT 'sample-draft','Draft placeholder (must never appear publicly).',id,'draft' FROM scholars WHERE slug='sample-scholar-a';`)
  return sql.join('\n')
}
