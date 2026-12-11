const express = require('express');

const router = express.Router();

router.use((req, res, next) => {
    if (!req.session.userid) return res.redirect('/users/login');
    next();
});

router.use((req, res, next) => {
    if (!req.session.userid) return res.redirect('/users/login');
    next();
});



router.route('/write')
.get((req,res)=>{
    res.render('write');
})
.post(async(req,res)=>{
    // fetch post data
    const {title, content} = req.body;
    const userid = req.session.userid;
    if ( !title || !content ){
        return res.status(400).send('필수 값이 입력되지 않았습니다.')
    }
    // mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');

    // 글 등록
    try{
        let sql = `insert into board values(NULL, '${userid}','${title}','${content}',0, now(),'')`;
        let [results] = await dbConn.query(sql);
        console.log('글쓰기 성공',res);
        return res.render('write_res', {error: false});
    }catch(err){
        console.error('쿼리 실행 오류:',err);
        return res.status(400).send('쿼리 실행 오류');
    }
});


// 리스트

router.route('/list{/:page}')
.get(async(req,res)=>{
    let page = Number(req.params.page || 0);
    if (!Number.isInteger(page) || page < 0) page = 0;
    // db 연결
    let dbConn = require('../db/dbConnect');
    // 전체 글의 수 확인
    let totalCount = 0; // 전체 글 수
    let pageCount = 5; // 페이지당 글 수
    let totalPage = 0; // 전체 페이지 수
    let offset = 0; // 페이지의 첫 글의 위치
    try{
        let sql = `select count(*) as cnt from board`;
        let [results] = await dbConn.query(sql);
        totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount/pageCount);
        if (page < 0) page = 0;
        if (page >= totalPage) page = totalPage - 1;
        offset = page * pageCount;
    } catch (err){
        console.error('전체 글 개수 조회 오류:',err);
        return res.status(400).send('게시판 목록 조회 오류');
    }

    try{
        let sql = `select idx, userid, title,reg_date, hit from board order by idx desc limit ${offset}, ${pageCount}`;
        let [rows] = await dbConn.query(sql);
        return res.render('list', {rows: rows, page: page, totalPage: totalPage});
    }catch(err){
        console.error(`${page} 페이지 글목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }


});
// 글 보기
router.route('/view/:idx')
.get(async(req,res)=>{
    // 글 번호 파라미터 받기
    let idx = req.params.idx;

    // db 연결
    let dbConn = require("../db/dbConnect");

    function nl2br(str){
        if( typeof str != 'string') return str;
        return str.replace(/\n/g, '<br>');
    }

    try{
        // 해당 글 불러오기
        let sql = `select * from board where idx = ${idx}`;
        let [rows] = await dbConn.query(sql);
        if( rows.length == 0 ) return res.status(400).send('글이 존재하지 않습니다.');

        let page = Number(req.query.page || 0);
           let isOwner = (rows[0].userid == req.session.userid);
           if (!isOwner) {
               await dbConn.query(`update board set hit = hit + 1 where idx = ?`, [idx]);
               rows[0].hit += 1;
           }
        let [likeRows] = await dbConn.query(`select count(*) as cnt from board_like where idx = ${idx}`);
        let [myLike] = await dbConn.query(`select * from board_like where idx = ${idx} and userid = '${req.session.userid}'`);
        let [comments] = await dbConn.query(`select * from comment where idx = ${idx} order by cidx asc`);
        rows[0].content = nl2br(rows[0].content);

        return res.render('view', {
            row: rows[0], page: page, isOwner: isOwner,
            likeCount: likeRows[0].cnt, liked: myLike.length > 0, comments: comments
        });
    } catch (err){
        console.error(`${idx} 번호 글 조회 오류:`, err);
        res.status(400).send('글 조회 오류');
    }
});

router.route('/edit/:idx')
.get(async(req,res)=>{
    let idx = req.params.idx;
    // 글 조회
    let dbConn = require("../db/dbConnect");

    try{
        // 해당 글 불러오기
        let sql = `select * from board where idx = ${idx}`;
        let [rows] = await dbConn.query(sql);
        if( rows.length == 0 ) return res.status(400).send('글이 존재하지 않습니다.');
        if( rows[0].userid != req.session.userid ) return res.status(403).send('수정 권한이 없습니다.');

        return res.render('edit', {row: rows[0]});
    } catch (err){
        console.error(`${idx} 번호 글 조회 오류:`, err);
        res.status(400).send('글 조회 오류');
    }
})
.post(async(req,res)=>{
    let idx = req.params.idx;

    let { userid, title, content } = req.body;
    if (!userid || !title || !content){
        return res.status(400).send('필수값이 입력되지 않았습니다.');

    }
    let dbConn = require('../db/dbConnect');

    try{
        let sql = `update board set title = ?, content = ? where idx = ? and userid = ?`;
        let [results] = await dbConn.query(sql, [title, content, idx, req.session.userid]);
        return res.render('edit_res', {error: false});
    } catch(err){
        console.error('update 쿼리 오류:',err);
        return res.render('edit_res', {error: true});
    }

});

router.route('/del/:idx')
.get(async(req,res)=>{
    let idx = req.params.idx;
    let dbConn = require('../db/dbConnect');
    try{
        let [rows] = await dbConn.query(`select userid from board where idx = ${idx}`);
        if( rows.length == 0 ) return res.status(400).send('글이 존재하지 않습니다.');
        if( rows[0].userid != req.session.userid ) return res.status(403).send('삭제 권한이 없습니다.');
    } catch(err){
        console.error('글 조회 오류:', err);
        return res.status(400).send('글 조회 오류');
    }
    return res.render('del', {idx: idx});
})
.post(async(req,res)=>{
    let idx = req.params.idx;
    let dbConn = require('../db/dbConnect');
        try{
        let sql = `delete from board where idx = '${idx}' and userid = '${req.session.userid}'`;
        let [results] = await dbConn.query(sql);
        return res.render('del_res',{error:false});
    } catch(err){
        console.error('update 쿼리 오류:',err);
        return res.render('edit_res', {error: true});
    }
})
// 좋아요
router.route('/like/:idx')
.post(async(req,res)=>{
    let idx = req.params.idx;
    let userid = req.session.userid;
    let page = req.body.page || 0;
    let dbConn = require('../db/dbConnect');
    try{
        let [rows] = await dbConn.query(`select * from board_like where idx = ${idx} and userid = '${userid}'`);
        if (rows.length > 0) {
            await dbConn.query(`delete from board_like where idx = ${idx} and userid = '${userid}'`);
        } else {
            await dbConn.query(`insert into board_like values(${idx}, '${userid}')`);
        }
        return res.redirect(`/board/view/${idx}?page=${page}`);
    } catch(err){
        console.error('좋아요 오류:', err);
        return res.status(400).send('좋아요 오류');
    }
});


// 댓글 작성
router.route('/comment/:idx')
.post(async(req,res)=>{
    let idx = req.params.idx;
    let userid = req.session.userid;
    let { content, page } = req.body;
    if (!content) return res.status(400).send('댓글 내용을 입력하세요.');
    let dbConn = require('../db/dbConnect');
    try{
        await dbConn.query(`insert into comment values(NULL, ${idx}, '${userid}', '${content}', now())`);
        return res.redirect(`/board/view/${idx}?page=${page || 0}`);
    } catch(err){
        console.error('댓글 오류:', err);
        return res.status(400).send('댓글 등록 오류');
    }
});
module.exports = router;