export const getPermitModuleFromRequest = (req) => {
  // A selected portal is server-side state.  Do not allow a request header to
  // switch databases after a user has made a selection.
  const moduleFromSession = req.session?.permit_module;
  const moduleFromHeader = req.headers['x-permit-module'];
  const moduleFromQuery = req.query.module;
  const moduleFromBody = req.body?.module;

  const selected = moduleFromSession || moduleFromHeader || moduleFromQuery || moduleFromBody;
  if (selected === 'wood' || selected === 'wood_processing' || selected === 'wood-processing') {
    return 'wood';
  }
  if (selected === 'dealer' || selected === 'lumber' || selected === 'lumber_dealer' || selected === 'lumber-dealer') {
    return 'dealer';
  }
  return null;
};

export const resolvePermitModule = (req) => getPermitModuleFromRequest(req) || null;

export const sessionModuleFor = (module) => module === 'dealer' ? 'lumber_dealer' : 'wood_processing';
