/* (선택) 중계(TURN) 서버 설정
   대부분은 비워 두면 됩니다. 학생 폰을 '데이터'로 접속시켰을 때만 계속 연결이 안 되는 학교라면,
   무료 TURN 서비스에서 받은 주소·아이디·비밀번호를 아래처럼 적어 넣으세요. (예시는 실제로 동작하지 않음)

   window.GOJEON_TURN = [
     { urls: "turn:예시.relay.metered.ca:80", username: "받은아이디", credential: "받은비밀번호" },
     { urls: "turns:예시.relay.metered.ca:443?transport=tcp", username: "받은아이디", credential: "받은비밀번호" },
   ];
*/
window.GOJEON_TURN = null;
