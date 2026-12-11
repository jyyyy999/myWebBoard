const express = require('express');

const path = require('path');

const app = express();

const crypto = require('crypto');

const PORT = Number(process.env.PORT) || 3000 ;

//뷰 엔진 설정
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

//정적 파일 서비스 설정
app.use(express.static(path.join(__dirname,'public')));

//바디파서
app.use(express.json());
app.use(express.urlencoded({extended:true}));

// 세션 설정
const session = require('express-session');
app.use(session({
    secret: crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: true,
    cookie: {
        maxAge: 1000*60*24
    }
}))

app.get('/', (req, res) => {
    if (!req.session.userid) return res.redirect('/users/login');
    return res.redirect('/board/list');
});

// 라우터 미들웨어 등록
app.use('/users', require('./routes/userRoutes'));
app.use('/board', require('./routes/boardRoutes'));
//서버 실행
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sever is running on port:${PORT}`);
});