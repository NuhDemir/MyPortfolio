export const loginAdminUseCase = async (
  { identity, password, ip, userAgent },
  { authService }
) => {
  if (!identity || !password) {
    throw new Error("Kullanıcı adı/email ve şifre gereklidir.");
  }

  return authService.login({ identity, password, ip, userAgent });
};

export default loginAdminUseCase;
